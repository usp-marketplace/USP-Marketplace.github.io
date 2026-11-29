-- Allow senders to mark their own messages as delivered when recipient is online.
grant update (delivered_at) on public.usp_messages to authenticated;

drop policy if exists "usp_messages_mark_delivered_by_sender" on public.usp_messages;
create policy "usp_messages_mark_delivered_by_sender"
on public.usp_messages for update to authenticated
using (
  sender_id = auth.uid()
  and exists (
    select 1 from public.usp_conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (select 1 from public.usp_admins a where a.user_id = auth.uid())))
  )
)
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.usp_conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid()
        or (c.kind = 'support' and exists (select 1 from public.usp_admins a where a.user_id = auth.uid())))
  )
);
