-- USP Marketplace: marketplace workflow foundation
-- Run this migration in Supabase SQL Editor after reviewing it.
-- This migration does NOT enable live USDT custody or automatic blockchain payouts.

create table if not exists public.usp_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.services
  add column if not exists status text not null default 'pending'
    check (status in ('pending','approved','rejected','suspended')),
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by uuid references auth.users(id),
  add column if not exists rejection_reason text,
  add column if not exists delivery_time_minutes integer not null default 4320 check (delivery_time_minutes between 1 and 525600);

create index if not exists services_status_created_idx
  on public.services(status, created_at desc);

alter table public.orders
  add column if not exists final_price numeric(18,6),
  add column if not exists buyer_fee numeric(18,6),
  add column if not exists seller_fee numeric(18,6),
  add column if not exists late_fee numeric(18,6) not null default 0,
  add column if not exists delivery_deadline timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists buyer_confirmed_at timestamptz,
  add column if not exists payout_status text not null default 'not_ready'
    check (payout_status in ('not_ready','held','pending','paid','refunded','disputed'));

create table if not exists public.service_offers (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete restrict,
  seller_id uuid not null references auth.users(id) on delete restrict,
  buyer_id uuid not null references auth.users(id) on delete restrict,
  amount numeric(18,6) not null check (amount > 0),
  delivery_days integer not null check (delivery_days between 1 and 365),
  message text,
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','withdrawn','expired')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create table if not exists public.usp_deposits (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references auth.users(id) on delete restrict,
  network text not null check (network in ('TRC20','ERC20','BEP20','POLYGON')),
  amount numeric(18,6) not null check (amount > 0),
  txid text not null,
  screenshot_path text,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  admin_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  unique(network, txid)
);

create table if not exists public.usp_wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  deposit_id uuid references public.usp_deposits(id) on delete restrict,
  entry_type text not null check (entry_type in
    ('deposit_credit','buyer_order_debit','seller_payout','buyer_refund','platform_fee','adjustment')),
  amount numeric(18,6) not null check (amount <> 0),
  status text not null default 'pending'
    check (status in ('pending','available','held','completed','reversed')),
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.seller_warnings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users(id) on delete restrict,
  order_id uuid references public.orders(id) on delete set null,
  reason text not null,
  warning_number integer not null check (warning_number between 1 and 3),
  created_at timestamptz not null default now(),
  waived_at timestamptz,
  waived_by uuid references auth.users(id)
);

create table if not exists public.seller_shop_status (
  seller_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','suspended')),
  warning_count integer not null default 0 check (warning_count between 0 and 3),
  suspended_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists offers_buyer_created_idx on public.service_offers(buyer_id, created_at desc);
create index if not exists deposits_buyer_created_idx on public.usp_deposits(buyer_id, submitted_at desc);
create index if not exists ledger_user_created_idx on public.usp_wallet_ledger(user_id, created_at desc);
create index if not exists warnings_seller_created_idx on public.seller_warnings(seller_id, created_at desc);

alter table public.usp_admins enable row level security;
alter table public.service_offers enable row level security;
alter table public.usp_deposits enable row level security;
alter table public.usp_wallet_ledger enable row level security;
alter table public.seller_warnings enable row level security;
alter table public.seller_shop_status enable row level security;

-- Admin membership is managed only by the project owner in Supabase SQL Editor.
-- Do not expose a public policy that lets users promote themselves to admin.
create policy "admins can read admin roster"
  on public.usp_admins for select to authenticated
  using (user_id = auth.uid());

create policy "offer participants can read offers"
  on public.service_offers for select to authenticated
  using (seller_id = auth.uid() or buyer_id = auth.uid()
    or exists (select 1 from public.usp_admins a where a.user_id = auth.uid()));

create policy "sellers can create offers"
  on public.service_offers for insert to authenticated
  with check (
    seller_id = auth.uid()
    and exists (
      select 1 from public.services s
      where s.id = service_id and s.seller_id = auth.uid() and s.status = 'approved'
    )
    and not exists (
      select 1 from public.seller_shop_status ss
      where ss.seller_id = auth.uid() and ss.status = 'suspended'
    )
  );

-- Offer acceptance/rejection must be implemented with a server-side RPC that
-- atomically checks wallet funds, computes fees, and creates the order.
-- No direct UPDATE policy is granted to buyers/sellers for offer rows.

create policy "buyers can read own deposits"
  on public.usp_deposits for select to authenticated
  using (buyer_id = auth.uid() or exists (select 1 from public.usp_admins a where a.user_id = auth.uid()));

create policy "buyers can submit own deposits"
  on public.usp_deposits for insert to authenticated
  with check (buyer_id = auth.uid() and status = 'pending' and reviewed_by is null);

create policy "users can read own wallet ledger"
  on public.usp_wallet_ledger for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.usp_admins a where a.user_id = auth.uid()));

create policy "admins can read all warnings"
  on public.seller_warnings for select to authenticated
  using (seller_id = auth.uid() or exists (select 1 from public.usp_admins a where a.user_id = auth.uid()));

create policy "sellers can read own shop status"
  on public.seller_shop_status for select to authenticated
  using (seller_id = auth.uid() or exists (select 1 from public.usp_admins a where a.user_id = auth.uid()));

-- Service visibility: replace the earlier public-read policy so only approved listings are public.
drop policy if exists "services_public_read" on public.services;
drop policy if exists "services_public_select" on public.services;
create policy "services_public_select" on public.services
  for select to anon, authenticated
  using (
    status = 'approved'
    or seller_id = auth.uid()
    or exists (select 1 from public.usp_admins a where a.user_id = auth.uid())
  );

-- Seller insert is always pending; clients cannot self-approve listings.
drop policy if exists "services_seller_insert" on public.services;
create policy "services_seller_insert" on public.services
  for insert to authenticated
  with check (seller_id = auth.uid() and status = 'pending' and approved_by is null);

drop policy if exists "services_seller_update" on public.services;
create policy "services_seller_update" on public.services
  for update to authenticated
  using (seller_id = auth.uid() or exists (select 1 from public.usp_admins a where a.user_id = auth.uid()))
  with check (
    (seller_id = auth.uid() and status = 'pending' and approved_by is null)
    or exists (select 1 from public.usp_admins a where a.user_id = auth.uid())
  );

drop policy if exists "services_seller_delete" on public.services;
create policy "services_seller_delete" on public.services
  for delete to authenticated
  using (seller_id = auth.uid() or exists (select 1 from public.usp_admins a where a.user_id = auth.uid()));

grant select, insert, update, delete on public.service_offers, public.usp_deposits,
  public.usp_wallet_ledger, public.seller_warnings, public.seller_shop_status, public.usp_admins
  to authenticated;
grant select on public.services to anon, authenticated;
