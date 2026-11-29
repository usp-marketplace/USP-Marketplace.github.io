-- USP Marketplace: profiles, listing media, wallet holds, deposits, withdrawals and reports
-- Safe internal-ledger foundation only. No private keys, signing, or automatic blockchain transfers.
-- Run after migrations 001-006 have been applied successfully.

alter table public.profiles
  add column if not exists date_of_birth date,
  add column if not exists avatar_path text;

alter table public.services
  add column if not exists image_paths text[] not null default '{}';

alter table public.service_offers
  add column if not exists quantity numeric(18,6),
  add column if not exists delivery_value integer,
  add column if not exists delivery_unit text,
  add column if not exists warranty_days integer not null default 0;

alter table public.orders
  add column if not exists quantity numeric(18,6),
  add column if not exists warranty_days integer not null default 0;

alter table public.usp_deposits
  add column if not exists approved_at timestamptz;

alter table public.usp_wallet_ledger
  drop constraint if exists usp_wallet_ledger_entry_type_check;
alter table public.usp_wallet_ledger
  add constraint usp_wallet_ledger_entry_type_check
  check (entry_type in (
    'deposit_credit','buyer_order_debit','seller_payout','buyer_refund',
    'platform_fee','adjustment','cashout_debit','cashout_refund'
  ));

alter table public.service_offers
  drop constraint if exists service_offers_delivery_unit_check;
alter table public.service_offers
  add constraint service_offers_delivery_unit_check
  check (delivery_unit is null or delivery_unit in ('minutes','hours','days'));
alter table public.service_offers
  drop constraint if exists service_offers_quantity_check;
alter table public.service_offers
  add constraint service_offers_quantity_check
  check (quantity is null or quantity > 0);
alter table public.service_offers
  drop constraint if exists service_offers_delivery_value_check;
alter table public.service_offers
  add constraint service_offers_delivery_value_check
  check (delivery_value is null or delivery_value between 1 and 525600);
alter table public.service_offers
  drop constraint if exists service_offers_warranty_days_check;
alter table public.service_offers
  add constraint service_offers_warranty_days_check
  check (warranty_days between 0 and 3650);

alter table public.services
  drop constraint if exists services_minimum_price_check;
alter table public.services
  add constraint services_minimum_price_check check (price >= 0.01);

alter table public.usp_deposits
  drop constraint if exists usp_deposits_minimum_amount_check;
alter table public.usp_deposits
  add constraint usp_deposits_minimum_amount_check check (amount >= 1);

create table if not exists public.usp_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  network text not null check (network in ('TRC20','ERC20','BEP20','POLYGON')),
  destination_address text not null,
  gross_amount numeric(18,6) not null check (gross_amount >= 10),
  fee_amount numeric(18,6) not null,
  net_amount numeric(18,6) not null,
  status text not null default 'processing'
    check (status in ('processing','complete','rejected')),
  tx_hash text,
  admin_note text,
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  constraint usp_withdrawals_fee_check check (fee_amount = round(gross_amount * 0.01, 6)),
  constraint usp_withdrawals_net_check check (net_amount = gross_amount - fee_amount)
);

create index if not exists usp_withdrawals_user_requested_idx
  on public.usp_withdrawals(user_id, requested_at desc);
create index if not exists usp_withdrawals_status_requested_idx
  on public.usp_withdrawals(status, requested_at);

create table if not exists public.usp_seller_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete restrict,
  seller_id uuid not null references auth.users(id) on delete restrict,
  order_id uuid references public.orders(id) on delete set null,
  conversation_id uuid references public.usp_conversations(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  reason text not null,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create index if not exists usp_seller_reports_created_idx
  on public.usp_seller_reports(created_at desc);

alter table public.usp_withdrawals enable row level security;
alter table public.usp_seller_reports enable row level security;

drop policy if exists usp_withdrawals_read_own_admin on public.usp_withdrawals;
create policy usp_withdrawals_read_own_admin on public.usp_withdrawals
  for select to authenticated
  using (user_id = auth.uid() or exists(select 1 from public.usp_admins a where a.user_id = auth.uid()));

drop policy if exists usp_reports_read_reporter_admin on public.usp_seller_reports;
create policy usp_reports_read_reporter_admin on public.usp_seller_reports
  for select to authenticated
  using (reporter_id = auth.uid() or exists(select 1 from public.usp_admins a where a.user_id = auth.uid()));

drop policy if exists usp_reports_insert_buyer on public.usp_seller_reports;
create policy usp_reports_insert_buyer on public.usp_seller_reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and exists(select 1 from public.orders o where o.id = order_id and o.buyer_id = auth.uid() and o.seller_id = usp_seller_reports.seller_id)
  );

drop policy if exists usp_reports_admin_update on public.usp_seller_reports;
create policy usp_reports_admin_update on public.usp_seller_reports
  for update to authenticated
  using (exists(select 1 from public.usp_admins a where a.user_id = auth.uid()))
  with check (exists(select 1 from public.usp_admins a where a.user_id = auth.uid()));

grant select on public.usp_withdrawals, public.usp_seller_reports to authenticated;
grant select, insert, update on public.usp_seller_reports to authenticated;

-- Public listing images and profile avatars. Upload paths must begin with the caller's auth UID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('usp-listing-images','usp-listing-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists usp_listing_images_upload_own on storage.objects;
create policy usp_listing_images_upload_own on storage.objects
  for insert to authenticated
  with check(bucket_id='usp-listing-images' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists usp_listing_images_update_own on storage.objects;
create policy usp_listing_images_update_own on storage.objects
  for update to authenticated
  using(bucket_id='usp-listing-images' and (storage.foldername(name))[1]=auth.uid()::text)
  with check(bucket_id='usp-listing-images' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists usp_listing_images_delete_own on storage.objects;
create policy usp_listing_images_delete_own on storage.objects
  for delete to authenticated
  using(bucket_id='usp-listing-images' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists usp_listing_images_public_read on storage.objects;
create policy usp_listing_images_public_read on storage.objects
  for select to anon,authenticated using(bucket_id='usp-listing-images');

-- Mark seller proceeds held on insertion; they become available only after 12 hours.
create or replace function public.usp_hold_seller_payout()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.entry_type = 'seller_payout' then new.status := 'held'; end if;
  return new;
end; $$;

drop trigger if exists usp_hold_seller_payout_trigger on public.usp_wallet_ledger;
create trigger usp_hold_seller_payout_trigger
before insert on public.usp_wallet_ledger
for each row execute function public.usp_hold_seller_payout();

create or replace function public.usp_release_matured_seller_payouts()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if not exists(select 1 from public.usp_admins a where a.user_id = auth.uid()) then
    raise exception 'Admin access required.';
  end if;
  update public.usp_wallet_ledger
  set status='available'
  where entry_type='seller_payout' and status='held'
    and created_at <= now() - interval '12 hours';
  get diagnostics v_count = row_count;
  return v_count;
end; $$;

create or replace function public.usp_review_deposit(
  p_deposit_id uuid, p_approve boolean, p_admin_note text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_dep public.usp_deposits%rowtype;
begin
  if not exists(select 1 from public.usp_admins a where a.user_id = auth.uid()) then
    raise exception 'Admin access required.';
  end if;
  select * into v_dep from public.usp_deposits where id=p_deposit_id for update;
  if not found then raise exception 'Deposit not found.'; end if;
  if v_dep.status <> 'pending' then raise exception 'Deposit already reviewed.'; end if;
  update public.usp_deposits
  set status=case when p_approve then 'approved' else 'rejected' end,
      admin_note=p_admin_note, reviewed_at=now(), approved_at=case when p_approve then now() else null end,
      reviewed_by=auth.uid()
  where id=p_deposit_id;
  if p_approve then
    insert into public.usp_wallet_ledger(user_id,deposit_id,entry_type,amount,status,description)
    values(v_dep.buyer_id,v_dep.id,'deposit_credit',v_dep.amount,'held','Approved USDT deposit; 24-hour withdrawal lock');
  end if;
  return jsonb_build_object('deposit_id',p_deposit_id,'status',case when p_approve then 'approved' else 'rejected' end);
end; $$;

create or replace function public.usp_release_matured_deposits()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if not exists(select 1 from public.usp_admins a where a.user_id = auth.uid()) then
    raise exception 'Admin access required.';
  end if;
  update public.usp_wallet_ledger l set status='available'
  from public.usp_deposits d
  where l.deposit_id=d.id and l.entry_type='deposit_credit' and l.status='held'
    and d.approved_at <= now() - interval '24 hours';
  get diagnostics v_count = row_count;
  return v_count;
end; $$;

create or replace function public.usp_request_cashout(
  p_network text, p_destination_address text, p_gross_amount numeric
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_available numeric(18,6);
  v_fee numeric(18,6);
  v_net numeric(18,6);
  v_week_count integer;
  v_withdrawal uuid;
begin
  if v_user is null then raise exception 'Please sign in.'; end if;
  if p_network not in ('TRC20','ERC20','BEP20','POLYGON') then raise exception 'Select a supported USDT network.'; end if;
  if length(trim(coalesce(p_destination_address,''))) < 20 then raise exception 'Enter a valid USDT wallet address.'; end if;
  if p_gross_amount < 10 then raise exception 'Minimum cash out is 10 USDT.'; end if;
  if extract(hour from (now() at time zone 'Asia/Karachi')) < 12 then
    raise exception 'Cash out requests are open from 12:00 PM to 12:00 AM Pakistan time.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 1));
  select count(*) into v_week_count from public.usp_withdrawals
   where user_id=v_user and requested_at >= now()-interval '7 days';
  if v_week_count >= 2 then raise exception 'Weekly cash out limit reached: maximum 2 withdrawals in 7 days.'; end if;
  select coalesce(sum(amount),0) into v_available from public.usp_wallet_ledger
   where user_id=v_user and status='available';
  if v_available < p_gross_amount then
    raise exception 'LOW BALANCE. Available: %, required: % USDT.',v_available,p_gross_amount;
  end if;
  v_fee := round(p_gross_amount*0.01,6);
  v_net := p_gross_amount-v_fee;
  insert into public.usp_withdrawals(user_id,network,destination_address,gross_amount,fee_amount,net_amount)
  values(v_user,p_network,trim(p_destination_address),p_gross_amount,v_fee,v_net)
  returning id into v_withdrawal;
  insert into public.usp_wallet_ledger(user_id,entry_type,amount,status,description)
  values(v_user,'cashout_debit',-p_gross_amount,'available','Cash out reserve; 1% fee included in requested amount');
  return jsonb_build_object('withdrawal_id',v_withdrawal,'gross_amount',p_gross_amount,'fee',v_fee,'net_amount',v_net,'status','processing');
end; $$;

create or replace function public.usp_admin_complete_cashout(
  p_withdrawal_id uuid, p_tx_hash text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.usp_withdrawals%rowtype;
begin
  if not exists(select 1 from public.usp_admins a where a.user_id=auth.uid()) then raise exception 'Admin access required.'; end if;
  if length(trim(coalesce(p_tx_hash,''))) < 12 then raise exception 'Enter the blockchain transaction hash.'; end if;
  select * into v_row from public.usp_withdrawals where id=p_withdrawal_id for update;
  if not found then raise exception 'Withdrawal not found.'; end if;
  if v_row.status <> 'processing' then raise exception 'Withdrawal is not processing.'; end if;
  update public.usp_withdrawals set status='complete',tx_hash=trim(p_tx_hash),completed_at=now(),reviewed_by=auth.uid()
   where id=p_withdrawal_id;
  return jsonb_build_object('withdrawal_id',p_withdrawal_id,'status','complete','net_amount',v_row.net_amount);
end; $$;

revoke all on function public.usp_release_matured_seller_payouts() from public;
revoke all on function public.usp_review_deposit(uuid,boolean,text) from public;
revoke all on function public.usp_release_matured_deposits() from public;
revoke all on function public.usp_request_cashout(text,text,numeric) from public;
revoke all on function public.usp_admin_complete_cashout(uuid,text) from public;
grant execute on function public.usp_release_matured_seller_payouts() to authenticated;
grant execute on function public.usp_review_deposit(uuid,boolean,text) to authenticated;
grant execute on function public.usp_release_matured_deposits() to authenticated;
grant execute on function public.usp_request_cashout(text,text,numeric) to authenticated;
grant execute on function public.usp_admin_complete_cashout(uuid,text) to authenticated;

