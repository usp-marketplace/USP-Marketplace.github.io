-- USP Marketplace — Migration 012 REVIEW DRAFT
-- File intentionally stored under supabase/drafts/, NOT supabase/migrations/.
-- DO NOT RUN until this draft and the matching frontend change have both
-- been reviewed and tested against a Supabase test project. The matching
-- frontend update routes admin decisions through usp_admin_resolve_seller_report().
-- This migration does not schedule pg_cron or perform blockchain transfers.
--
-- Refund policy approved by product owner:
-- FULL buyer refund = original order debit, including the 3% buyer fee.
--
-- Financial correction model:
-- 1) Keep wallet ledger entries; refund by adding a positive buyer_refund row.
-- 2) Reverse the order's seller_payout ledger row so future seller earnings
--    offset any amount already withdrawn. The buyer refund remains full.
-- 3) Record platform fees in a separate append-only fee ledger; reverse
--    buyer/seller/late fees if an order is fully refunded.
--
-- IMPORTANT: This is a draft. Review the preflight checks and run in a
-- controlled maintenance window only after testing on a Supabase branch/project.

begin;

-- ---------------------------------------------------------------------------
-- 0. Preconditions: fail early if the live schema is not the audited schema.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.orders') is null
     or to_regclass('public.usp_wallet_ledger') is null
     or to_regclass('public.usp_deposits') is null
     or to_regclass('public.usp_withdrawals') is null
     or to_regclass('public.usp_seller_reports') is null
     or to_regclass('public.usp_admins') is null then
    raise exception 'USP Migration 012 preflight failed: one or more required tables are missing.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='orders' and column_name='payout_status'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='orders' and column_name='buyer_fee'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='orders' and column_name='seller_fee'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='orders' and column_name='late_fee'
  ) then
    raise exception 'USP Migration 012 preflight failed: audited orders fee/payout columns are missing.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='usp_wallet_ledger' and column_name='withdrawal_id'
  ) then
    raise exception 'USP Migration 012 preflight failed: usp_wallet_ledger.withdrawal_id is missing.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Restrict dangerous direct table privileges.
--    SECURITY DEFINER RPCs owned by postgres continue to perform controlled
--    ledger/deposit/cashout writes. Normal users retain only required reads
--    and the intended deposit/report submission columns.
-- ---------------------------------------------------------------------------

-- Wallet ledger: immutable to client roles; authenticated SELECT remains.
revoke insert, update, delete, truncate, trigger, references
  on table public.usp_wallet_ledger
  from anon, authenticated;

-- Deposits: buyers may submit and read their own rows under RLS; no direct
-- client update/delete or truncate.
revoke update, delete, truncate, trigger, references
  on table public.usp_deposits
  from anon, authenticated;

-- Withdrawals: read-only for authenticated users under RLS; RPCs handle writes.
revoke insert, update, delete, truncate, trigger, references
  on table public.usp_withdrawals
  from anon, authenticated;

-- Orders: no client-side table destruction.
revoke truncate, trigger, references
  on table public.orders
  from anon, authenticated;

-- Conversations/messages: remove unnecessary destructive/trigger privileges.
revoke truncate, trigger, references
  on table public.usp_conversations, public.usp_messages
  from anon, authenticated;

-- Seller reports: preserve buyer report creation and admin review, but restrict
-- insert/update to the exact columns used by the existing client.
revoke insert, update, truncate, trigger, references
  on table public.usp_seller_reports
  from anon, authenticated;

revoke insert (
  id, reporter_id, seller_id, order_id, conversation_id, service_id,
  reason, status, admin_note, created_at, reviewed_at, reviewed_by
) on table public.usp_seller_reports from authenticated;

revoke insert, update on table public.usp_seller_reports from authenticated;

grant insert (
  reporter_id, seller_id, order_id, conversation_id, service_id, reason
) on table public.usp_seller_reports to authenticated;

-- No direct report UPDATE is granted. Admin review must use the protected
-- SECURITY DEFINER resolver RPC, which performs the status and money changes
-- together in one transaction. Keep the existing SELECT and INSERT RLS policies.

-- ---------------------------------------------------------------------------
-- 2. Add the release-after timestamp without replacing the live payout CHECK.
--    The latest live verification returned "Disputed payout status allowed = true".
--    Preserve the existing CHECK and fail safely if that verification changes.
-- ---------------------------------------------------------------------------

alter table public.orders
  add column if not exists payout_release_after timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    where c.conrelid = 'public.orders'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%payout_status%'
      and pg_get_constraintdef(c.oid) ilike '%disputed%'
  ) then
    raise exception 'USP Migration 012 preflight failed: existing orders CHECK does not allow payout_status disputed; review the live constraint before changing it.';
  end if;
end;
$$;

create index if not exists usp_seller_reports_order_status_idx
  on public.usp_seller_reports(order_id, status);

create index if not exists usp_wallet_ledger_order_entry_status_idx
  on public.usp_wallet_ledger(order_id, entry_type, status);

-- ---------------------------------------------------------------------------
-- 3. Append-only platform fee register.
--    Fees are accounting records, not spendable user wallet balances.
-- ---------------------------------------------------------------------------

create table if not exists public.usp_platform_fee_ledger (
  id uuid primary key default gen_random_uuid(),
  fee_type text not null
    check (fee_type in ('buyer_fee','seller_fee','late_fee','cashout_fee')),
  order_id uuid references public.orders(id) on delete restrict,
  withdrawal_id uuid references public.usp_withdrawals(id) on delete restrict,
  amount numeric(18,6) not null check (amount > 0),
  is_reversal boolean not null default false,
  created_at timestamptz not null default now(),
  constraint usp_platform_fee_source_check check (
    (fee_type in ('buyer_fee','seller_fee','late_fee')
      and order_id is not null and withdrawal_id is null)
    or
    (fee_type = 'cashout_fee'
      and withdrawal_id is not null and order_id is null)
  )
);

create unique index if not exists usp_platform_fee_order_unique
  on public.usp_platform_fee_ledger(order_id, fee_type, is_reversal)
  where order_id is not null;

create unique index if not exists usp_platform_fee_withdrawal_unique
  on public.usp_platform_fee_ledger(withdrawal_id, fee_type, is_reversal)
  where withdrawal_id is not null;

alter table public.usp_platform_fee_ledger enable row level security;

drop policy if exists usp_platform_fee_admin_read
  on public.usp_platform_fee_ledger;

create policy usp_platform_fee_admin_read
  on public.usp_platform_fee_ledger
  for select to authenticated
  using (exists (
    select 1 from public.usp_admins a where a.user_id = auth.uid()
  ));

revoke all on table public.usp_platform_fee_ledger
  from public, anon, authenticated;
grant select on table public.usp_platform_fee_ledger to authenticated;

-- Backfill historical order fees. A seller/late fee is counted only after
-- buyer confirmation; buyer fee is recorded when the order exists.
insert into public.usp_platform_fee_ledger
  (fee_type, order_id, amount, is_reversal)
select 'buyer_fee', o.id, o.buyer_fee, false
from public.orders o
where coalesce(o.buyer_fee, 0) > 0
on conflict do nothing;

insert into public.usp_platform_fee_ledger
  (fee_type, order_id, amount, is_reversal)
select 'seller_fee', o.id, o.seller_fee, false
from public.orders o
where o.buyer_confirmed_at is not null
  and coalesce(o.seller_fee, 0) > 0
on conflict do nothing;

insert into public.usp_platform_fee_ledger
  (fee_type, order_id, amount, is_reversal)
select 'late_fee', o.id, o.late_fee, false
from public.orders o
where o.buyer_confirmed_at is not null
  and coalesce(o.late_fee, 0) > 0
on conflict do nothing;

-- Cashout fee is earned only after the withdrawal is marked complete.
insert into public.usp_platform_fee_ledger
  (fee_type, withdrawal_id, amount, is_reversal)
select 'cashout_fee', w.id, w.fee_amount, false
from public.usp_withdrawals w
where w.status = 'complete'
  and coalesce(w.fee_amount, 0) > 0
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4. Automatically record new fees from existing order/cashout lifecycle.
-- ---------------------------------------------------------------------------

create or replace function public.usp_record_order_platform_fees()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if coalesce(new.buyer_fee, 0) > 0 then
      insert into public.usp_platform_fee_ledger(fee_type, order_id, amount)
      values ('buyer_fee', new.id, new.buyer_fee)
      on conflict do nothing;
    end if;

    if new.buyer_confirmed_at is not null then
      if coalesce(new.seller_fee, 0) > 0 then
        insert into public.usp_platform_fee_ledger(fee_type, order_id, amount)
        values ('seller_fee', new.id, new.seller_fee)
        on conflict do nothing;
      end if;
      if coalesce(new.late_fee, 0) > 0 then
        insert into public.usp_platform_fee_ledger(fee_type, order_id, amount)
        values ('late_fee', new.id, new.late_fee)
        on conflict do nothing;
      end if;
    end if;
  else
    if new.buyer_fee is distinct from old.buyer_fee
       and coalesce(new.buyer_fee, 0) > 0 then
      insert into public.usp_platform_fee_ledger(fee_type, order_id, amount)
      values ('buyer_fee', new.id, new.buyer_fee)
      on conflict do nothing;
    end if;

    if new.buyer_confirmed_at is not null
       and (old.buyer_confirmed_at is null
            or new.seller_fee is distinct from old.seller_fee
            or new.late_fee is distinct from old.late_fee) then
      if coalesce(new.seller_fee, 0) > 0 then
        insert into public.usp_platform_fee_ledger(fee_type, order_id, amount)
        values ('seller_fee', new.id, new.seller_fee)
        on conflict do nothing;
      end if;
      if coalesce(new.late_fee, 0) > 0 then
        insert into public.usp_platform_fee_ledger(fee_type, order_id, amount)
        values ('late_fee', new.id, new.late_fee)
        on conflict do nothing;
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists usp_record_order_platform_fees_trigger on public.orders;
create trigger usp_record_order_platform_fees_trigger
after insert or update of buyer_fee, seller_fee, late_fee, buyer_confirmed_at
on public.orders
for each row execute function public.usp_record_order_platform_fees();

create or replace function public.usp_record_cashout_platform_fee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'complete'
     and old.status is distinct from new.status
     and coalesce(new.fee_amount, 0) > 0 then
    insert into public.usp_platform_fee_ledger(fee_type, withdrawal_id, amount)
    values ('cashout_fee', new.id, new.fee_amount)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists usp_record_cashout_platform_fee_trigger
  on public.usp_withdrawals;

create trigger usp_record_cashout_platform_fee_trigger
after update of status on public.usp_withdrawals
for each row execute function public.usp_record_cashout_platform_fee();

-- ---------------------------------------------------------------------------
-- 5. Opening an order-linked seller report automatically disputes the order
--    and re-holds any seller payout that has not already been reversed.
-- ---------------------------------------------------------------------------

create or replace function public.usp_open_order_dispute_from_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  -- Reports without an order remain ordinary support reports; they do not
  -- affect wallet payouts. Only order-linked reports open a payout dispute.
  if new.order_id is null then
    return new;
  end if;

  select * into v_order
  from public.orders
  where id = new.order_id
  for update;

  if not found then
    raise exception 'Dispute order not found.';
  end if;

  if v_order.buyer_id is distinct from new.reporter_id
     or v_order.seller_id is distinct from new.seller_id then
    raise exception 'Report participants do not match the order.';
  end if;

  if v_order.payout_status = 'refunded' then
    raise exception 'This order has already been refunded.';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'A cancelled order cannot be disputed.';
  end if;

  update public.orders
  set payout_status = 'disputed',
      payout_release_after = null
  where id = new.order_id;

  update public.usp_wallet_ledger
  set status = 'held'
  where order_id = new.order_id
    and entry_type = 'seller_payout'
    and status in ('available','completed');

  return new;
end;
$$;

drop trigger if exists usp_open_order_dispute_from_report_trigger
  on public.usp_seller_reports;

create trigger usp_open_order_dispute_from_report_trigger
after insert on public.usp_seller_reports
for each row execute function public.usp_open_order_dispute_from_report();

-- ---------------------------------------------------------------------------
-- 6. Admin-only dispute resolution.
--    refund_buyer = full original buyer debit, including the 3% buyer fee.
--    release_seller = clear the dispute and restart the 12-hour payout hold.
--    dismiss = dismiss report and clear the dispute using the same safe hold.
-- ---------------------------------------------------------------------------

create or replace function public.usp_admin_resolve_seller_report(
  p_report_id uuid,
  p_decision text,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.usp_seller_reports%rowtype;
  v_order public.orders%rowtype;
  v_refund numeric(18,6);
  v_new_report_status text;
  v_has_payout boolean;
begin
  if auth.uid() is null
     or not exists (
       select 1 from public.usp_admins a where a.user_id = auth.uid()
     ) then
    raise exception 'Admin access required.';
  end if;

  if p_decision is null or p_decision not in ('refund_buyer','release_seller','dismiss') then
    raise exception 'Choose refund_buyer, release_seller, or dismiss.';
  end if;

  select * into v_report
  from public.usp_seller_reports
  where id = p_report_id
  for update;

  if not found then
    raise exception 'Seller report not found.';
  end if;

  if v_report.status not in ('open','reviewing') then
    raise exception 'This report has already been reviewed.';
  end if;

  -- Non-order support reports can be closed/dismissed, but cannot trigger
  -- a financial refund because there is no linked order or original debit.
  if v_report.order_id is null then
    if p_decision = 'refund_buyer' then
      raise exception 'This report has no linked order; a buyer refund cannot be issued.';
    end if;

    v_new_report_status := case
      when p_decision = 'dismiss' then 'dismissed'
      else 'resolved'
    end;

    update public.usp_seller_reports
    set status = v_new_report_status,
        admin_note = coalesce(p_admin_note, admin_note),
        reviewed_at = now(),
        reviewed_by = auth.uid()
    where id = v_report.id;

    return jsonb_build_object(
      'report_id', p_report_id,
      'decision', p_decision,
      'status', v_new_report_status,
      'order_linked', false
    );
  end if;

  select * into v_order
  from public.orders
  where id = v_report.order_id
  for update;

  if not found then
    raise exception 'Related order not found.';
  end if;

  if p_decision = 'refund_buyer' then
    if v_order.payout_status = 'refunded' then
      raise exception 'This order has already been refunded.';
    end if;

    select coalesce(sum(-l.amount), 0)
      into v_refund
    from public.usp_wallet_ledger l
    where l.order_id = v_order.id
      and l.user_id = v_order.buyer_id
      and l.entry_type = 'buyer_order_debit'
      and l.amount < 0;

    if v_refund <= 0 then
      raise exception 'Original buyer debit was not found; refund was not created.';
    end if;

    if exists (
      select 1 from public.usp_wallet_ledger l
      where l.order_id = v_order.id
        and l.entry_type = 'buyer_refund'
        and l.amount > 0
    ) then
      raise exception 'A buyer refund entry already exists for this order.';
    end if;

    -- Reverse the seller's order payout entry. If already withdrawn, this
    -- creates a negative seller wallet balance that future earnings offset.
    update public.usp_wallet_ledger
    set status = 'reversed'
    where order_id = v_order.id
      and user_id = v_order.seller_id
      and entry_type = 'seller_payout'
      and status in ('held','available','completed');

    -- Full buyer refund: the source debit includes order amount + buyer fee.
    insert into public.usp_wallet_ledger
      (user_id, order_id, entry_type, amount, status, description)
    values
      (v_order.buyer_id, v_order.id, 'buyer_refund', v_refund, 'available',
       'Full dispute refund including the original 3% buyer fee');

    -- Reverse all order fees recorded by the platform fee register.
    insert into public.usp_platform_fee_ledger
      (fee_type, order_id, amount, is_reversal)
    select f.fee_type, f.order_id, f.amount, true
    from public.usp_platform_fee_ledger f
    where f.order_id = v_order.id
      and f.is_reversal = false
    on conflict do nothing;

    update public.orders
    set payout_status = 'refunded',
        payout_release_after = null,
        status = case when status = 'in_progress' then 'cancelled' else status end
    where id = v_order.id;

    update public.usp_seller_reports
    set status = 'resolved',
        admin_note = coalesce(p_admin_note, admin_note),
        reviewed_at = now(),
        reviewed_by = auth.uid()
    where order_id = v_order.id
      and status in ('open','reviewing');

    return jsonb_build_object(
      'report_id', p_report_id,
      'order_id', v_order.id,
      'decision', p_decision,
      'buyer_refund', v_refund,
      'refund_includes_buyer_fee', true,
      'status', 'resolved'
    );
  end if;

  if v_order.payout_status = 'refunded' then
    raise exception 'A refunded order cannot return to seller payout.';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'A cancelled order cannot be released to the seller.';
  end if;

  v_new_report_status := case
    when p_decision = 'dismiss' then 'dismissed'
    else 'resolved'
  end;

  update public.usp_seller_reports
  set status = v_new_report_status,
      admin_note = coalesce(p_admin_note, admin_note),
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = v_report.id;

  -- If another report remains open, keep the order disputed. The final
  -- report decision is the only one that can release the order from dispute.
  if exists (
    select 1 from public.usp_seller_reports r
    where r.order_id = v_order.id
      and r.status in ('open','reviewing')
  ) then
    return jsonb_build_object(
      'report_id', p_report_id,
      'order_id', v_order.id,
      'decision', p_decision,
      'status', v_new_report_status,
      'order_still_disputed', true
    );
  end if;

  select exists (
    select 1 from public.usp_wallet_ledger l
    where l.order_id = v_order.id
      and l.entry_type = 'seller_payout'
      and l.status in ('held','available')
  ) into v_has_payout;

  update public.usp_wallet_ledger
  set status = 'held'
  where order_id = v_order.id
    and entry_type = 'seller_payout'
    and status = 'available';

  update public.orders
  set payout_status = case when status = 'completed' then 'pending' else 'held' end,
      payout_release_after = case
        when v_has_payout then now() + interval '12 hours'
        else null
      end
  where id = v_order.id;

  return jsonb_build_object(
    'report_id', p_report_id,
    'order_id', v_order.id,
    'decision', p_decision,
    'status', v_new_report_status,
    'order_still_disputed', false,
    'seller_payout_release_after', case
      when v_has_payout then (now() + interval '12 hours')
      else null
    end
  );
end;
$$;

revoke all on function public.usp_admin_resolve_seller_report(uuid,text,text)
  from public, anon;
grant execute on function public.usp_admin_resolve_seller_report(uuid,text,text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Make both automatic and manual seller-payout release paths dispute-safe.
--    The existing 24-hour deposit maturity rule remains unchanged.
-- ---------------------------------------------------------------------------

create or replace function public.usp_system_release_matured_wallet_holds()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
  v_count integer := 0;
begin
  update public.usp_wallet_ledger l
  set status = 'available'
  from public.usp_deposits d
  where l.deposit_id = d.id
    and l.entry_type = 'deposit_credit'
    and l.status = 'held'
    and d.approved_at <= now() - interval '24 hours';

  get diagnostics v_count = row_count;
  v_total := v_total + v_count;

  update public.usp_wallet_ledger l
  set status = 'available'
  from public.orders o
  where l.order_id = o.id
    and l.entry_type = 'seller_payout'
    and l.status = 'held'
    and o.status = 'completed'
    and o.payout_status in ('pending','held')
    and coalesce(o.payout_release_after, l.created_at + interval '12 hours') <= now()
    and not exists (
      select 1 from public.usp_seller_reports r
      where r.order_id = o.id
        and r.status in ('open','reviewing')
    );

  get diagnostics v_count = row_count;
  v_total := v_total + v_count;

  update public.orders o
  set payout_status = 'paid',
      payout_release_after = null
  where o.payout_status in ('pending','held')
    and o.status = 'completed'
    and exists (
      select 1 from public.usp_wallet_ledger l
      where l.order_id = o.id
        and l.entry_type = 'seller_payout'
        and l.status = 'available'
    )
    and not exists (
      select 1 from public.usp_seller_reports r
      where r.order_id = o.id
        and r.status in ('open','reviewing')
    );

  return v_total;
end;
$$;

revoke all on function public.usp_system_release_matured_wallet_holds()
  from public, anon, authenticated;

create or replace function public.usp_release_matured_seller_payouts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.uid() is null
     or not exists (
       select 1 from public.usp_admins a where a.user_id = auth.uid()
     ) then
    raise exception 'Admin access required.';
  end if;

  update public.usp_wallet_ledger l
  set status = 'available'
  from public.orders o
  where l.order_id = o.id
    and l.entry_type = 'seller_payout'
    and l.status = 'held'
    and o.status = 'completed'
    and o.payout_status in ('pending','held')
    and coalesce(o.payout_release_after, l.created_at + interval '12 hours') <= now()
    and not exists (
      select 1 from public.usp_seller_reports r
      where r.order_id = o.id
        and r.status in ('open','reviewing')
    );

  get diagnostics v_count = row_count;

  update public.orders o
  set payout_status = 'paid',
      payout_release_after = null
  where o.payout_status in ('pending','held')
    and o.status = 'completed'
    and exists (
      select 1 from public.usp_wallet_ledger l
      where l.order_id = o.id
        and l.entry_type = 'seller_payout'
        and l.status = 'available'
    )
    and not exists (
      select 1 from public.usp_seller_reports r
      where r.order_id = o.id
        and r.status in ('open','reviewing')
    );

  return v_count;
end;
$$;

revoke all on function public.usp_release_matured_seller_payouts()
  from public, anon;
grant execute on function public.usp_release_matured_seller_payouts()
  to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Prevent buyer delivery confirmation while an order is disputed.
--    All existing late-fee and seller-warning behavior is retained.
-- ---------------------------------------------------------------------------

create or replace function public.usp_confirm_order_delivery(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_buyer uuid := auth.uid();
  v_order public.orders%rowtype;
  v_late boolean;
  v_late_fee numeric(18,6) := 0;
  v_net numeric(18,6);
  v_warning_count integer;
begin
  if v_buyer is null then
    raise exception 'You must be signed in.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then raise exception 'Order not found.'; end if;
  if v_order.buyer_id <> v_buyer then raise exception 'This order does not belong to you.'; end if;
  if v_order.payout_status = 'disputed'
     or exists (
       select 1 from public.usp_seller_reports r
       where r.order_id = p_order_id
         and r.status in ('open','reviewing')
     ) then
    raise exception 'This order has an open dispute. Wait for admin resolution.';
  end if;

  if v_order.status <> 'in_progress' or v_order.delivered_at is null then
    raise exception 'Seller must mark the order delivered before confirmation.';
  end if;
  if v_order.buyer_confirmed_at is not null then
    raise exception 'Delivery is already confirmed.';
  end if;

  v_late := v_order.delivery_deadline is not null
    and v_order.delivered_at > v_order.delivery_deadline;

  if v_late then
    v_late_fee := round(coalesce(v_order.final_price, v_order.amount) * 0.02, 6);
  end if;

  v_net := coalesce(v_order.final_price, v_order.amount)
    - coalesce(v_order.seller_fee,
      round(coalesce(v_order.final_price, v_order.amount) * 0.03, 6))
    - v_late_fee;

  if v_net < 0 then
    raise exception 'Calculated seller payout is invalid.';
  end if;

  update public.orders
  set status = 'completed',
      buyer_confirmed_at = now(),
      late_fee = v_late_fee,
      payout_status = 'pending',
      payout_release_after = now() + interval '12 hours'
  where id = p_order_id;

  insert into public.usp_wallet_ledger
    (user_id, order_id, entry_type, amount, status, description)
  values
    (v_order.seller_id, p_order_id, 'seller_payout', v_net, 'available',
     case when v_late
       then 'Seller proceeds after 3% fee and 2% late penalty'
       else 'Seller proceeds after 3% fee'
     end);

  if v_late then
    select coalesce(warning_count, 0)
      into v_warning_count
    from public.seller_shop_status
    where seller_id = v_order.seller_id
    for update;

    v_warning_count := least(coalesce(v_warning_count, 0) + 1, 3);

    insert into public.seller_warnings
      (seller_id, order_id, reason, warning_number)
    values
      (v_order.seller_id, p_order_id,
       'Order delivered after the agreed deadline', v_warning_count);

    insert into public.seller_shop_status
      (seller_id, status, warning_count, suspended_at, updated_at)
    values
      (v_order.seller_id,
       case when v_warning_count >= 3 then 'suspended' else 'active' end,
       v_warning_count,
       case when v_warning_count >= 3 then now() else null end,
       now())
    on conflict (seller_id) do update
      set warning_count = excluded.warning_count,
          status = case
            when excluded.warning_count >= 3 then 'suspended'
            else public.seller_shop_status.status
          end,
          suspended_at = case
            when excluded.warning_count >= 3
              then coalesce(public.seller_shop_status.suspended_at, now())
            else public.seller_shop_status.suspended_at
          end,
          updated_at = now();
  end if;

  return jsonb_build_object(
    'order_id', p_order_id,
    'completed', true,
    'late', v_late,
    'late_penalty', v_late_fee,
    'seller_net', v_net,
    'warning_added', v_late
  );
end;
$$;

revoke all on function public.usp_confirm_order_delivery(uuid)
  from public;
grant execute on function public.usp_confirm_order_delivery(uuid)
  to authenticated;

-- Deliberately do NOT schedule pg_cron here. The job was confirmed absent;
-- schedule only after this draft is tested and the admin UI uses the resolver.

commit;

-- POST-RUN VERIFICATION (run separately after an approved deployment):
-- 1) SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--      WHERE conrelid='public.orders'::regclass AND conname='orders_payout_status_check';
-- 2) SELECT grantee, privilege_type FROM information_schema.role_table_grants
--      WHERE table_schema='public' AND table_name='usp_wallet_ledger';
-- 3) SELECT proname, prosecdef FROM pg_proc
--      WHERE pronamespace='public'::regnamespace
--        AND proname IN ('usp_admin_resolve_seller_report',
--                        'usp_system_release_matured_wallet_holds',
--                        'usp_release_matured_seller_payouts');
-- 4) Confirm no cron job was created by this migration.
