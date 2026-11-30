-- USP delivery extension requests: buyer-caused delay and admin-approved extensions
-- Run AFTER 202611300002_financial_dispute_security.sql.
-- Seller requests are never self-approved. Only an authenticated USP admin may approve.

begin;

create table if not exists public.usp_delivery_extension_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete restrict,
  cause_type text not null check (cause_type in ('buyer_delay','other')),
  requested_minutes integer not null check (requested_minutes between 1 and 525600),
  reason text not null check (length(trim(reason)) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  previous_deadline timestamptz,
  approved_deadline timestamptz
);

create index if not exists usp_delivery_extension_order_created_idx
  on public.usp_delivery_extension_requests(order_id, created_at desc);
create index if not exists usp_delivery_extension_status_created_idx
  on public.usp_delivery_extension_requests(status, created_at);

create unique index if not exists usp_one_pending_delivery_extension_per_order
  on public.usp_delivery_extension_requests(order_id)
  where status = 'pending';

alter table public.usp_delivery_extension_requests enable row level security;

drop policy if exists usp_delivery_extension_read_participants_admin
  on public.usp_delivery_extension_requests;
create policy usp_delivery_extension_read_participants_admin
  on public.usp_delivery_extension_requests
  for select to authenticated
  using (
    requester_id = auth.uid()
    or exists (
      select 1 from public.orders o
      where o.id = usp_delivery_extension_requests.order_id and (o.buyer_id = auth.uid() or o.seller_id = auth.uid())
    )
    or exists (select 1 from public.usp_admins a where a.user_id = auth.uid())
  );

drop policy if exists usp_delivery_extension_seller_create
  on public.usp_delivery_extension_requests;
create policy usp_delivery_extension_seller_create
  on public.usp_delivery_extension_requests
  for insert to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'pending'
    and reviewed_at is null
    and reviewed_by is null
    and exists (
      select 1 from public.orders o
      where o.id = usp_delivery_extension_requests.order_id
        and o.seller_id = auth.uid()
        and o.status = 'in_progress'
        and o.delivered_at is null
    )
  );

revoke all on table public.usp_delivery_extension_requests from public, anon, authenticated;
grant select, insert on table public.usp_delivery_extension_requests to authenticated;

create or replace function public.usp_admin_review_delivery_extension(
  p_request_id uuid,
  p_approve boolean,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.usp_delivery_extension_requests%rowtype;
  v_order public.orders%rowtype;
  v_previous_deadline timestamptz;
  v_new_deadline timestamptz;
begin
  if auth.uid() is null or not exists (
    select 1 from public.usp_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'Admin access required.';
  end if;

  select * into v_request
  from public.usp_delivery_extension_requests
  where id = p_request_id
  for update;

  if not found then raise exception 'Extension request not found.'; end if;
  if v_request.status <> 'pending' then raise exception 'This extension request has already been reviewed.'; end if;

  select * into v_order
  from public.orders
  where id = v_request.order_id
  for update;

  if not found then raise exception 'Related order not found.'; end if;
  if v_order.status <> 'in_progress' or v_order.delivered_at is not null then
    raise exception 'An extension can only be approved before the seller marks the order delivered.';
  end if;

  v_previous_deadline := v_order.delivery_deadline;

  if p_approve then
    if v_previous_deadline is null then
      v_new_deadline := now() + make_interval(mins => v_request.requested_minutes);
    else
      v_new_deadline := v_previous_deadline + make_interval(mins => v_request.requested_minutes);
    end if;

    if v_new_deadline > now() + interval '365 days' then
      raise exception 'The resulting delivery deadline cannot be more than 365 days from now.';
    end if;

    update public.orders
    set delivery_deadline = v_new_deadline
    where id = v_order.id;

    update public.usp_delivery_extension_requests
    set status = 'approved',
        admin_note = p_admin_note,
        reviewed_at = now(),
        reviewed_by = auth.uid(),
        previous_deadline = v_previous_deadline,
        approved_deadline = v_new_deadline
    where id = p_request_id;

    return jsonb_build_object(
      'request_id', p_request_id,
      'status', 'approved',
      'cause_type', v_request.cause_type,
      'previous_deadline', v_previous_deadline,
      'approved_deadline', v_new_deadline,
      'added_minutes', v_request.requested_minutes
    );
  end if;

  update public.usp_delivery_extension_requests
  set status = 'rejected',
      admin_note = p_admin_note,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_request_id;

  return jsonb_build_object('request_id', p_request_id, 'status', 'rejected');
end;
$$;

revoke all on function public.usp_admin_review_delivery_extension(uuid,boolean,text)
  from public, anon;
grant execute on function public.usp_admin_review_delivery_extension(uuid,boolean,text)
  to authenticated;

commit;
