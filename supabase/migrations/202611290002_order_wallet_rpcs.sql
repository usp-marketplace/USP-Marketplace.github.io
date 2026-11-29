-- USP Marketplace: atomic offer acceptance and delivery settlement
-- Run only after 202611290001_marketplace_workflows.sql succeeded.
-- This uses an internal ledger only; it does NOT verify blockchain deposits or send external crypto.

create or replace function public.usp_accept_offer(p_offer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_buyer uuid := auth.uid();
  v_offer public.service_offers%rowtype;
  v_service public.services%rowtype;
  v_available numeric(18,6);
  v_buyer_fee numeric(18,6);
  v_seller_fee numeric(18,6);
  v_total numeric(18,6);
  v_order_id uuid;
begin
  if v_buyer is null then
    raise exception 'You must be signed in.';
  end if;

  select * into v_offer
  from public.service_offers
  where id = p_offer_id
  for update;

  if not found then raise exception 'Offer not found.'; end if;
  if v_offer.buyer_id <> v_buyer then raise exception 'This offer does not belong to you.'; end if;
  if v_offer.status <> 'pending' then raise exception 'This offer is no longer pending.'; end if;

  select * into v_service
  from public.services
  where id = v_offer.service_id
  for share;

  if not found or v_service.status <> 'approved' or v_service.seller_id <> v_offer.seller_id then
    raise exception 'This service is not available.';
  end if;

  if exists (
    select 1 from public.seller_shop_status ss
    where ss.seller_id = v_offer.seller_id and ss.status = 'suspended'
  ) then
    raise exception 'This seller cannot accept new orders.';
  end if;

  -- Serialize purchases for this buyer so two simultaneous accepts cannot overspend.
  perform pg_advisory_xact_lock(hashtextextended(v_buyer::text, 0));

  select coalesce(sum(amount), 0) into v_available
  from public.usp_wallet_ledger
  where user_id = v_buyer and status = 'available';

  v_buyer_fee := round(v_offer.amount * 0.03, 6);
  v_seller_fee := round(v_offer.amount * 0.03, 6);
  v_total := v_offer.amount + v_buyer_fee;

  if v_available < v_total then
    raise exception 'Insufficient available USDT balance. Required: %, available: %.', v_total, v_available;
  end if;

  insert into public.orders (
    buyer_id, seller_id, service_id, amount, status,
    final_price, buyer_fee, seller_fee, delivery_deadline, payout_status
  ) values (
    v_buyer, v_offer.seller_id, v_offer.service_id, v_offer.amount, 'in_progress',
    v_offer.amount, v_buyer_fee, v_seller_fee,
    now() + make_interval(days => v_offer.delivery_days), 'held'
  )
  returning id into v_order_id;

  insert into public.usp_wallet_ledger (
    user_id, order_id, entry_type, amount, status, description
  ) values (
    v_buyer, v_order_id, 'buyer_order_debit', -v_total, 'available',
    'Order payment including 3% buyer fee'
  );

  update public.service_offers
  set status = 'accepted', responded_at = now()
  where id = p_offer_id;

  return jsonb_build_object(
    'order_id', v_order_id,
    'final_price', v_offer.amount,
    'buyer_fee', v_buyer_fee,
    'seller_fee', v_seller_fee,
    'buyer_total', v_total,
    'delivery_deadline', now() + make_interval(days => v_offer.delivery_days)
  );
end;
$$;

create or replace function public.usp_mark_order_delivered(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller uuid := auth.uid();
  v_order public.orders%rowtype;
begin
  if v_seller is null then raise exception 'You must be signed in.'; end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then raise exception 'Order not found.'; end if;
  if v_order.seller_id <> v_seller then raise exception 'This order does not belong to you.'; end if;
  if v_order.status <> 'in_progress' then raise exception 'This order cannot be marked delivered.'; end if;
  if v_order.delivered_at is not null then raise exception 'This order is already marked delivered.'; end if;

  update public.orders
  set delivered_at = now()
  where id = p_order_id;

  return jsonb_build_object('order_id', p_order_id, 'delivered_at', now());
end;
$$;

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
  v_shop_status text;
begin
  if v_buyer is null then raise exception 'You must be signed in.'; end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then raise exception 'Order not found.'; end if;
  if v_order.buyer_id <> v_buyer then raise exception 'This order does not belong to you.'; end if;
  if v_order.status <> 'in_progress' or v_order.delivered_at is null then
    raise exception 'Seller must mark the order delivered before confirmation.';
  end if;
  if v_order.buyer_confirmed_at is not null then raise exception 'Delivery is already confirmed.'; end if;

  v_late := v_order.delivery_deadline is not null and v_order.delivered_at > v_order.delivery_deadline;
  if v_late then
    v_late_fee := round(coalesce(v_order.final_price, v_order.amount) * 0.02, 6);
  end if;

  v_net := coalesce(v_order.final_price, v_order.amount)
    - coalesce(v_order.seller_fee, round(coalesce(v_order.final_price, v_order.amount) * 0.03, 6))
    - v_late_fee;

  if v_net < 0 then raise exception 'Calculated seller payout is invalid.'; end if;

  update public.orders
  set status = 'completed',
      buyer_confirmed_at = now(),
      late_fee = v_late_fee,
      payout_status = 'pending'
  where id = p_order_id;

  insert into public.usp_wallet_ledger (
    user_id, order_id, entry_type, amount, status, description
  ) values (
    v_order.seller_id, p_order_id, 'seller_payout', v_net, 'available',
    case when v_late then 'Seller proceeds after 3% fee and 2% late penalty' else 'Seller proceeds after 3% fee' end
  );

  if v_late then
    select coalesce(warning_count, 0) into v_warning_count
    from public.seller_shop_status
    where seller_id = v_order.seller_id
    for update;

    v_warning_count := least(coalesce(v_warning_count, 0) + 1, 3);

    insert into public.seller_warnings (seller_id, order_id, reason, warning_number)
    values (v_order.seller_id, p_order_id, 'Order delivered after the agreed deadline', v_warning_count);

    insert into public.seller_shop_status (seller_id, status, warning_count, suspended_at, updated_at)
    values (
      v_order.seller_id,
      case when v_warning_count >= 3 then 'suspended' else 'active' end,
      v_warning_count,
      case when v_warning_count >= 3 then now() else null end,
      now()
    )
    on conflict (seller_id) do update
      set warning_count = excluded.warning_count,
          status = case when excluded.warning_count >= 3 then 'suspended' else public.seller_shop_status.status end,
          suspended_at = case when excluded.warning_count >= 3 then coalesce(public.seller_shop_status.suspended_at, now()) else public.seller_shop_status.suspended_at end,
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

revoke all on function public.usp_accept_offer(uuid) from public;
revoke all on function public.usp_mark_order_delivered(uuid) from public;
revoke all on function public.usp_confirm_order_delivery(uuid) from public;
grant execute on function public.usp_accept_offer(uuid) to authenticated;
grant execute on function public.usp_mark_order_delivered(uuid) to authenticated;
grant execute on function public.usp_confirm_order_delivery(uuid) to authenticated;
