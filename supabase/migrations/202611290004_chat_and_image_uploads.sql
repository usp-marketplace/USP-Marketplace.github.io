-- USP conversations, support chat, buyer/seller chat and private image uploads
create table if not exists public.usp_conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('support','buyer_seller')),
  buyer_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid references auth.users(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  subject text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint usp_conversations_participants_check check (
    (kind = 'support' and seller_id is null)
    or (kind = 'buyer_seller' and seller_id is not null and seller_id <> buyer_id)
  )
);

create index if not exists usp_conversations_buyer_idx on public.usp_conversations(buyer_id, updated_at desc);
create index if not exists usp_conversations_seller_idx on public.usp_conversations(seller_id, updated_at desc);

create table if not exists public.usp_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.usp_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text,
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  created_at timestamptz not null default now(),
  constraint usp_messages_content_check check (
    (nullif(trim(coalesce(body,'')), '') is not null)
    or attachment_path is not null
  ),
  constraint usp_messages_attachment_type_check check (
    attachment_path is null
    or attachment_mime in ('image/jpeg','image/png','image/webp','image/gif')
  )
);

create index if not exists usp_messages_conversation_idx on public.usp_messages(conversation_id, created_at);

alter table public.usp_conversations enable row level security;
alter table public.usp_messages enable row level security;

grant select, insert on public.usp_conversations to authenticated;
grant select, insert on public.usp_messages to authenticated;

drop policy if exists "usp_conversations_read_members_admin" on public.usp_conversations;
create policy "usp_conversations_read_members_admin"
on public.usp_conversations for select to authenticated
using (
  buyer_id = auth.uid()
  or seller_id = auth.uid()
  or (kind = 'support' and exists (select 1 from public.usp_admins a where a.user_id = auth.uid()))
);

drop policy if exists "usp_conversations_create_buyer_chat" on public.usp_conversations;
create policy "usp_conversations_create_buyer_chat"
on public.usp_conversations for insert to authenticated
with check (
  buyer_id = auth.uid()
  and kind = 'buyer_seller'
  and seller_id is not null
  and seller_id <> auth.uid()
  and exists (select 1 from public.services s where s.id = service_id and s.seller_id = usp_conversations.seller_id and s.status = 'approved')
);

drop policy if exists "usp_conversations_create_support" on public.usp_conversations;
create policy "usp_conversations_create_support"
on public.usp_conversations for insert to authenticated
with check (
  buyer_id = auth.uid()
  and kind = 'support'
  and seller_id is null
);

drop policy if exists "usp_messages_read_members_admin" on public.usp_messages;
create policy "usp_messages_read_members_admin"
on public.usp_messages for select to authenticated
using (
  exists (
    select 1 from public.usp_conversations c
    where c.id = conversation_id
      and (
        c.buyer_id = auth.uid()
        or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (select 1 from public.usp_admins a where a.user_id = auth.uid()))
      )
  )
);

drop policy if exists "usp_messages_send_members_admin" on public.usp_messages;
create policy "usp_messages_send_members_admin"
on public.usp_messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.usp_conversations c
    where c.id = conversation_id
      and (
        c.buyer_id = auth.uid()
        or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (select 1 from public.usp_admins a where a.user_id = auth.uid()))
      )
  )
);

-- Private image bucket: max 5 MB per image.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('usp-chat-files', 'usp-chat-files', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "usp_chat_files_upload_members" on storage.objects;
create policy "usp_chat_files_upload_members"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'usp-chat-files'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.usp_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (
        c.buyer_id = auth.uid()
        or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (select 1 from public.usp_admins a where a.user_id = auth.uid()))
      )
  )
);

drop policy if exists "usp_chat_files_read_members" on storage.objects;
create policy "usp_chat_files_read_members"
on storage.objects for select to authenticated
using (
  bucket_id = 'usp-chat-files'
  and exists (
    select 1 from public.usp_conversations c
    where c.id::text = (storage.foldername(name))[1]
      and (
        c.buyer_id = auth.uid()
        or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (select 1 from public.usp_admins a where a.user_id = auth.uid()))
      )
  )
);

create or replace function public.usp_touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.usp_conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists usp_messages_touch_conversation on public.usp_messages;
create trigger usp_messages_touch_conversation
after insert on public.usp_messages
for each row execute function public.usp_touch_conversation();
