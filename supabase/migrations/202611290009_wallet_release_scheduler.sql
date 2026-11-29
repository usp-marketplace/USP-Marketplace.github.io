-- USP scheduled wallet releases and private deposit proof uploads
-- Run after migration 008. pg_cron scheduling is enabled only if the extension is available.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('usp-deposit-proofs','usp-deposit-proofs',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists usp_deposit_proofs_upload_own on storage.objects;
create policy usp_deposit_proofs_upload_own on storage.objects
 for insert to authenticated
 with check(bucket_id='usp-deposit-proofs' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists usp_deposit_proofs_read_owner_admin on storage.objects;
create policy usp_deposit_proofs_read_owner_admin on storage.objects
 for select to authenticated
 using(bucket_id='usp-deposit-proofs' and (
  (storage.foldername(name))[1]=auth.uid()::text
  or exists(select 1 from public.usp_admins a where a.user_id=auth.uid())
 ));

create or replace function public.usp_system_release_matured_wallet_holds()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_total integer := 0; v_count integer := 0;
begin
 update public.usp_wallet_ledger l set status='available'
 from public.usp_deposits d
 where l.deposit_id=d.id and l.entry_type='deposit_credit' and l.status='held'
   and d.approved_at <= now()-interval '24 hours';
 get diagnostics v_count = row_count; v_total := v_total + v_count;

 update public.usp_wallet_ledger set status='available'
 where entry_type='seller_payout' and status='held'
   and created_at <= now()-interval '12 hours'
   and not exists(
     select 1 from public.orders o
     where o.id=usp_wallet_ledger.order_id and o.payout_status='disputed'
   );
 get diagnostics v_count = row_count; v_total := v_total + v_count;
 return v_total;
end; $$;

revoke all on function public.usp_system_release_matured_wallet_holds() from public, anon, authenticated;

create or replace function public.usp_admin_release_matured_wallet_holds()
returns integer language plpgsql security definer set search_path = '' as $$
begin
 if not exists(select 1 from public.usp_admins a where a.user_id=auth.uid()) then
  raise exception 'Admin access required.';
 end if;
 return public.usp_system_release_matured_wallet_holds();
end; $$;
revoke all on function public.usp_admin_release_matured_wallet_holds() from public, anon;
grant execute on function public.usp_admin_release_matured_wallet_holds() to authenticated;

do $$
begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
   if not exists(select 1 from cron.job where jobname='usp-release-wallet-holds-every-5-min') then
     perform cron.schedule(
       'usp-release-wallet-holds-every-5-min',
       '*/5 * * * *',
       'select public.usp_system_release_matured_wallet_holds();'
     );
   end if;
 end if;
exception when others then
  raise notice 'USP wallet hold release was not scheduled. Enable pg_cron and schedule public.usp_system_release_matured_wallet_holds() every 5 minutes.';
end $$;
