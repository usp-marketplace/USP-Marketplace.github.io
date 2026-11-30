-- USP Marketplace: make the wallet ledger read-only to browser/API client roles.
-- Run this migration only after reviewing it and confirming the prior migrations
-- are applied to the intended Supabase project.
--
-- Users may still SELECT their own ledger rows through the existing RLS policy.
-- All ledger writes must happen inside trusted database functions/triggers.
-- SECURITY DEFINER functions owned by the database owner continue to work.
-- service_role is intentionally unchanged for trusted server-side operations.

begin;

revoke all privileges on table public.usp_wallet_ledger
  from public, anon, authenticated;

grant select on table public.usp_wallet_ledger
  to authenticated;

commit;

-- Verification (run separately after applying):
-- SELECT grantee, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE table_schema = 'public'
--   AND table_name = 'usp_wallet_ledger'
-- ORDER BY grantee, privilege_type;
--
-- Expected client-role result: authenticated has SELECT only; anon has no
-- privileges; PUBLIC has no privileges. RLS must remain enabled and the
-- existing "users can read own wallet ledger" policy must remain in place.
