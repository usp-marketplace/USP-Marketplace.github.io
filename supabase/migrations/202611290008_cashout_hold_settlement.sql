-- USP cash-out reservation accounting and admin rejection settlement
-- Run after 202611290007_wallet_profile_listing_foundation.sql.

alter table public.usp_wallet_ledger
  add column if not exists withdrawal_id uuid references public.usp_withdrawals(id) on delete restrict;

create index if not exists usp_wallet_ledger_withdrawal_idx
  on public.usp_wallet_ledger(withdrawal_id);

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
  if p_gross_amount is null or p_gross_amount < 10 then raise exception 'Minimum cash out is 10 USDT.'; end if;
  if (now() at time zone 'Asia/Karachi')::time < time '12:00'
     or (now() at time zone 'Asia/Karachi')::time >= time '24:00' then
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
  -- Remove gross amount from spendable funds and show the same reservation as held.
  insert into public.usp_wallet_ledger(user_id,withdrawal_id,entry_type,amount,status,description)
  values
    (v_user,v_withdrawal,'cashout_debit',-p_gross_amount,'available','Cash out amount reserved'),
    (v_user,v_withdrawal,'cashout_debit',p_gross_amount,'held','Cash out amount held while processing');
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
  update public.usp_wallet_ledger set status='completed'
   where withdrawal_id=p_withdrawal_id and amount>0 and status='held';
  return jsonb_build_object('withdrawal_id',p_withdrawal_id,'status','complete','net_amount',v_row.net_amount);
end; $$;

create or replace function public.usp_admin_reject_cashout(
  p_withdrawal_id uuid, p_admin_note text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.usp_withdrawals%rowtype;
begin
  if not exists(select 1 from public.usp_admins a where a.user_id=auth.uid()) then raise exception 'Admin access required.'; end if;
  select * into v_row from public.usp_withdrawals where id=p_withdrawal_id for update;
  if not found then raise exception 'Withdrawal not found.'; end if;
  if v_row.status <> 'processing' then raise exception 'Withdrawal is not processing.'; end if;
  update public.usp_withdrawals set status='rejected',admin_note=p_admin_note,reviewed_by=auth.uid()
   where id=p_withdrawal_id;
  update public.usp_wallet_ledger set status='reversed'
   where withdrawal_id=p_withdrawal_id and amount>0 and status='held';
  insert into public.usp_wallet_ledger(user_id,withdrawal_id,entry_type,amount,status,description)
  values(v_row.user_id,p_withdrawal_id,'cashout_refund',v_row.gross_amount,'available','Cash out rejected; reserved amount refunded');
  return jsonb_build_object('withdrawal_id',p_withdrawal_id,'status','rejected','refunded',v_row.gross_amount);
end; $$;

revoke all on function public.usp_request_cashout(text,text,numeric) from public;
revoke all on function public.usp_admin_complete_cashout(uuid,text) from public;
revoke all on function public.usp_admin_reject_cashout(uuid,text) from public;
grant execute on function public.usp_request_cashout(text,text,numeric) to authenticated;
grant execute on function public.usp_admin_complete_cashout(uuid,text) to authenticated;
grant execute on function public.usp_admin_reject_cashout(uuid,text) to authenticated;
