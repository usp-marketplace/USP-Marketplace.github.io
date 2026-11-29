-- Immutable chat messages with per-message read receipts
alter table public.usp_messages
  add column if not exists read_at timestamptz,
  add column if not exists delivered_at timestamptz;

-- Messages cannot be edited or deleted by buyers, sellers, or admins.
revoke update, delete on public.usp_messages from anon, authenticated;
grant select, insert on public.usp_messages to authenticated;

-- Recipient may mark a message as read, but cannot change its content.
grant update (read_at) on public.usp_messages to authenticated;

drop policy if exists "usp_messages_mark_read_by_recipient" on public.usp_messages;
create policy "usp_messages_mark_read_by_recipient"
on public.usp_messages for update to authenticated
using (
  sender_id <> auth.uid()
  and exists (
    select 1 from public.usp_conversations c
    where c.id = conversation_id
      and (
        c.buyer_id = auth.uid()
        or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (
          select 1 from public.usp_admins a where a.user_id = auth.uid()
        ))
      )
  )
)
with check (
  sender_id <> auth.uid()
  and exists (
    select 1 from public.usp_conversations c
    where c.id = conversation_id
      and (
        c.buyer_id = auth.uid()
        or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (
          select 1 from public.usp_admins a where a.user_id = auth.uid()
        ))
      )
  )
);
