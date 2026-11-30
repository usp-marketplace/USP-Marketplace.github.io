-- USP Marketplace — Wallet privilege hardening (REVIEW DRAFT)
-- Draft only: this file is intentionally outside supabase/migrations/.
-- Do NOT run against production until tested on a Supabase branch/project.
--
-- Purpose:
--   * Wallet ledger is read-only to browser clients.
--   * Withdrawal records are read-only to browser clients.
--   * Buyers may submit only the fields needed for a pending deposit.
--   * All wallet/deposit/withdrawal state changes remain inside trusted
--     SECURITY DEFINER RPCs and/or controlled admin workflows.
--
-- This script does not change wallet balances, move funds, approve deposits,
-- create withdrawals, or schedule any jobs.

begin;

-- Fail early if the expected schema is not present.
do $$
begin
  if to_regclass('public.usp_wallet_ledger') is null
     or to_regclass('public.usp_deposits') is null
     or to_regclass('public.usp_withdrawals') is null then
    raise exception 'Wallet privilege hardening preflight failed: required table missing.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='usp_deposits'
      and column_name='screenshot_path'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='usp_deposits'
      and column_name='txid'
  ) then
    raise exception 'Wallet privilege hardening preflight failed: deposit columns differ from expected schema.';
  end if;
end;
$$;

-- 1) Wallet ledger: authenticated users can read only rows allowed by RLS.
--    No browser role may insert, update, delete, truncate, or alter triggers.
revoke all privileges on table public.usp_wallet_ledger
  from public, anon, authenticated;
grant select on table public.usp_wallet_ledger to authenticated;

-- 2) Withdrawals: browser clients can read their own rows (RLS applies).
--    All create/review/complete/reject operations must use protected RPCs.
revoke all privileges on table public.usp_withdrawals
  from public, anon, authenticated;
grant select on table public.usp_withdrawals to authenticated;

-- 3) Deposits: allow read and only the exact insert fields used by the
--    deposit form. The database default supplies submitted_at; RLS must still
--    enforce buyer_id = auth.uid(), status = 'pending', reviewed_by IS NULL.
--    No client update/delete or ability to set admin review metadata.
revoke all privileges on table public.usp_deposits
  from public, anon, authenticated;
grant select on table public.usp_deposits to authenticated;
grant insert (
  buyer_id,
  network,
  amount,
  txid,
  screenshot_path,
  status
) on table public.usp_deposits to authenticated;

commit;

-- POST-TEST VERIFICATION (run separately in the test project):
-- A) Confirm browser roles have SELECT but no table-level wallet write rights:
-- select grantee, privilege_type
-- from information_schema.role_table_grants
-- where table_schema='public'
--   and table_name in ('usp_wallet_ledger','usp_deposits','usp_withdrawals')
--   and grantee in ('PUBLIC','anon','authenticated')
-- order by table_name, grantee, privilege_type;
--
-- B) Confirm the intended deposit INSERT column privileges only:
-- select grantee, column_name, privilege_type
-- from information_schema.column_privileges
-- where table_schema='public' and table_name='usp_deposits'
--   and grantee='authenticated'
-- order by column_name, privilege_type;
--
-- C) Test as a normal authenticated user:
--   1. SELECT own wallet/deposit/withdrawal rows succeeds (RLS limits rows).
--   2. INSERT a pending deposit with the six allowed fields succeeds.
--   3. INSERT a deposit setting reviewed_by/admin_note/reviewed_at fails.
--   4. UPDATE/DELETE a deposit fails.
--   5. INSERT/UPDATE/DELETE a wallet ledger row fails.
--   6. INSERT/UPDATE/DELETE a withdrawal row fails.
--   7. Existing authorized RPC flows still work and enforce their own checks.
--
-- Important: table owners and service_role remain privileged by design.
-- Never expose service_role credentials in the browser.
