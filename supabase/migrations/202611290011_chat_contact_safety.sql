-- USP chat contact-detail protection: block phone numbers and WhatsApp contact routes
-- Other ordinary work links remain allowed.

create or replace function public.usp_block_off_platform_contact_details()
returns trigger language plpgsql set search_path = '' as $$
begin
 if coalesce(new.body,'') ~* '(whatsapp|wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)' then
  raise exception 'Sharing WhatsApp contact details is not allowed in USP chat.';
 end if;
 if coalesce(new.body,'') ~ '(^|[^0-9])\+?[0-9][0-9[:space:]().-]{7,}[0-9]([^0-9]|$)' then
  raise exception 'Sharing phone numbers is not allowed in USP chat.';
 end if;
 return new;
end; $$;

drop trigger if exists usp_messages_block_contact_details on public.usp_messages;
create trigger usp_messages_block_contact_details
before insert on public.usp_messages
for each row execute function public.usp_block_off_platform_contact_details();
