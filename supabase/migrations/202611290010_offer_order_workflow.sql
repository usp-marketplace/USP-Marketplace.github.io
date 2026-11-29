-- USP offer negotiation, order number, accept/reject and report workflow
-- Run after migrations 007-009.

alter table public.service_offers add column if not exists conversation_id uuid references public.usp_conversations(id) on delete set null;

alter table public.orders
 add column if not exists order_number text unique
   default ('USP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));

create or replace function public.usp_send_offer(
 p_conversation_id uuid,
 p_quantity numeric,
 p_final_price numeric,
 p_delivery_value integer,
 p_delivery_unit text,
 p_warranty_days integer default 0,
 p_message text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 v_seller uuid := auth.uid();
 v_chat public.usp_conversations%rowtype;
 v_minutes integer;
 v_offer uuid;
begin
 if v_seller is null then raise exception 'Please sign in.'; end if;
 if p_quantity is null or p_quantity<=0 then raise exception 'Enter a valid quantity.'; end if;
 if p_final_price is null or p_final_price<=0 then raise exception 'Enter a valid final price.'; end if;
 if p_delivery_value is null or p_delivery_value<1 then raise exception 'Enter delivery time.'; end if;
 if p_delivery_unit not in ('minutes','hours','days') then raise exception 'Choose minutes, hours or days.'; end if;
 if coalesce(p_warranty_days,0)<0 or coalesce(p_warranty_days,0)>3650 then raise exception 'Warranty days are invalid.'; end if;
 select * into v_chat from public.usp_conversations where id=p_conversation_id for update;
 if not found or v_chat.kind<>'buyer_seller' or v_chat.seller_id<>v_seller then
  raise exception 'Only the seller in this buyer chat can send an offer.';
 end if;
 if not exists(select 1 from public.services s where s.id=v_chat.service_id and s.seller_id=v_seller and s.status='approved') then
  raise exception 'This listing is not available.';
 end if;
 if exists(select 1 from public.seller_shop_status ss where ss.seller_id=v_seller and ss.status='suspended') then
  raise exception 'Your shop is suspended.';
 end if;
 v_minutes:=p_delivery_value * case p_delivery_unit when 'minutes' then 1 when 'hours' then 60 else 1440 end;
 if v_minutes>525600 then raise exception 'Delivery time cannot exceed 365 days.'; end if;
 insert into public.service_offers(service_id,seller_id,buyer_id,amount,delivery_days,quantity,delivery_value,delivery_unit,warranty_days,message,conversation_id)
 values(v_chat.service_id,v_seller,v_chat.buyer_id,p_final_price,greatest(1,ceil(v_minutes::numeric/1440)::integer),p_quantity,p_delivery_value,p_delivery_unit,coalesce(p_warranty_days,0),p_message,p_conversation_id)
 returning id into v_offer;
 return jsonb_build_object('offer_id',v_offer,'quantity',p_quantity,'final_price',p_final_price,'delivery_value',p_delivery_value,'delivery_unit',p_delivery_unit,'warranty_days',coalesce(p_warranty_days,0),'status','pending');
end; $$;

create or replace function public.usp_reject_offer(p_offer_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_buyer uuid:=auth.uid(); v_offer public.service_offers%rowtype;
begin
 if v_buyer is null then raise exception 'Please sign in.'; end if;
 select * into v_offer from public.service_offers where id=p_offer_id for update;
 if not found then raise exception 'Offer not found.'; end if;
 if v_offer.buyer_id<>v_buyer then raise exception 'Only the buyer can reject this offer.'; end if;
 if v_offer.status<>'pending' then raise exception 'Offer is no longer pending.'; end if;
 update public.service_offers set status='rejected',responded_at=now() where id=p_offer_id;
 return jsonb_build_object('offer_id',p_offer_id,'status','rejected');
end; $$;

create or replace function public.usp_accept_offer(p_offer_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 v_buyer uuid:=auth.uid();
 v_offer public.service_offers%rowtype;
 v_service public.services%rowtype;
 v_available numeric(18,6);
 v_buyer_fee numeric(18,6);
 v_seller_fee numeric(18,6);
 v_total numeric(18,6);
 v_order_id uuid;
 v_minutes integer;
 v_deadline timestamptz;
 v_order_number text;
begin
 if v_buyer is null then raise exception 'You must be signed in.'; end if;
 select * into v_offer from public.service_offers where id=p_offer_id for update;
 if not found then raise exception 'Offer not found.'; end if;
 if v_offer.buyer_id<>v_buyer then raise exception 'This offer does not belong to you.'; end if;
 if v_offer.status<>'pending' then raise exception 'This offer is no longer pending.'; end if;
 select * into v_service from public.services where id=v_offer.service_id for share;
 if not found or v_service.status<>'approved' or v_service.seller_id<>v_offer.seller_id then raise exception 'This service is not available.'; end if;
 if exists(select 1 from public.seller_shop_status ss where ss.seller_id=v_offer.seller_id and ss.status='suspended') then raise exception 'This seller cannot accept new orders.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_buyer::text,0));
 select coalesce(sum(amount),0) into v_available from public.usp_wallet_ledger where user_id=v_buyer and status='available';
 v_buyer_fee:=round(v_offer.amount*0.03,6);
 v_seller_fee:=round(v_offer.amount*0.03,6);
 v_total:=v_offer.amount+v_buyer_fee;
 if v_available<v_total then raise exception 'LOW BALANCE. Required: % USDT, available: % USDT.',v_total,v_available; end if;
 v_minutes:=case
  when v_offer.delivery_value is null then v_offer.delivery_days*1440
  else v_offer.delivery_value*case v_offer.delivery_unit when 'minutes' then 1 when 'hours' then 60 else 1440 end
 end;
 v_deadline:=now()+make_interval(mins=>v_minutes);
 insert into public.orders(buyer_id,seller_id,service_id,amount,status,final_price,buyer_fee,seller_fee,delivery_deadline,payout_status,quantity,warranty_days)
 values(v_buyer,v_offer.seller_id,v_offer.service_id,v_offer.amount,'in_progress',v_offer.amount,v_buyer_fee,v_seller_fee,v_deadline,'held',coalesce(v_offer.quantity,1),coalesce(v_offer.warranty_days,0))
 returning id,order_number into v_order_id,v_order_number;
 insert into public.usp_wallet_ledger(user_id,order_id,entry_type,amount,status,description)
 values(v_buyer,v_order_id,'buyer_order_debit',-v_total,'available','Order payment including 3% buyer fee');
 update public.service_offers set status='accepted',responded_at=now() where id=p_offer_id;
 update public.usp_conversations set order_id=v_order_id,updated_at=now() where id=v_offer.conversation_id;
 return jsonb_build_object('order_id',v_order_id,'order_number',v_order_number,'quantity',coalesce(v_offer.quantity,1),'final_price',v_offer.amount,'buyer_fee',v_buyer_fee,'seller_fee',v_seller_fee,'buyer_total',v_total,'delivery_deadline',v_deadline,'warranty_days',coalesce(v_offer.warranty_days,0));
end; $$;

revoke all on function public.usp_send_offer(uuid,numeric,numeric,integer,text,integer,text) from public;
revoke all on function public.usp_reject_offer(uuid) from public;
revoke all on function public.usp_accept_offer(uuid) from public;
grant execute on function public.usp_send_offer(uuid,numeric,numeric,integer,text,integer,text) to authenticated;
grant execute on function public.usp_reject_offer(uuid) to authenticated;
grant execute on function public.usp_accept_offer(uuid) to authenticated;
