-- USP Support Inbox
create table if not exists public.usp_support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  account_type text not null check (account_type in ('buyer','seller')),
  category text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open','in_progress','closed')),
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists usp_support_tickets_created_at_idx
  on public.usp_support_tickets(created_at desc);
create index if not exists usp_support_tickets_user_id_idx
  on public.usp_support_tickets(user_id);

alter table public.usp_support_tickets enable row level security;
grant select, insert on public.usp_support_tickets to authenticated;
grant update on public.usp_support_tickets to authenticated;

drop policy if exists "support_user_read_own" on public.usp_support_tickets;
create policy "support_user_read_own"
on public.usp_support_tickets for select to authenticated
using (user_id = auth.uid());

drop policy if exists "support_user_create_own" on public.usp_support_tickets;
create policy "support_user_create_own"
on public.usp_support_tickets for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "support_admin_read_all" on public.usp_support_tickets;
create policy "support_admin_read_all"
on public.usp_support_tickets for select to authenticated
using (exists (
  select 1 from public.usp_admins a where a.user_id = auth.uid()
));

drop policy if exists "support_admin_update_all" on public.usp_support_tickets;
create policy "support_admin_update_all"
on public.usp_support_tickets for update to authenticated
using (exists (
  select 1 from public.usp_admins a where a.user_id = auth.uid()
))
with check (exists (
  select 1 from public.usp_admins a where a.user_id = auth.uid()
));
