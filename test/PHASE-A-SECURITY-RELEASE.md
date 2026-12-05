# USP Test — Phase A Security Release Audit

Release scope: **Test only** — repository `usp-marketplace/USP-Marketplace.github.io`, `test/` folder; Supabase project `thcryrcxaliokpdxeqvy`. Production was not accessed or changed.

## Verified server-side controls

- RLS is enabled on all 24 public tables (24/24).
- Critical admin RPCs for wallet movement, deposit review, cash-out completion/rejection, seller approval, and dispute resolution use `SECURITY DEFINER` with server-side `auth.uid()` membership checks against `public.usp_admins`; anonymous execution is revoked.
- Direct browser writes are denied for the wallet ledger, withdrawals, deposits, and admin roster. Profile account-role fields are protected by a database trigger.
- Wallet movement RPCs write ledger entries and an admin audit record. Deposit approval rejects requests without successful blockchain verification.
- Deposit TXIDs are protected by unique `(network, txid)` and case-insensitive unique `lower(trim(txid))` indexes.

## Deposit verification

- Supabase Edge Function `usp-verify-deposit` is **ACTIVE, version 5**, with JWT verification enabled.
- The function validates the authenticated user, network, TXID format, deposit amount, proof ownership/type/size, blockchain transaction success, receiving address, token contract, exact transfer amount, and network confirmation threshold before creating a pending deposit.
- Admin approval remains a separate server-guarded step; verified submission does not credit a wallet before approval.

## Upload restrictions

All six Test Storage buckets have server-enforced MIME allow-lists and file-size limits:

| Bucket | Allowed type(s) | Server limit |
|---|---|---:|
| `usp-listing-images` | JPEG, PNG, WEBP | 5 MB |
| `usp-chat-files` | JPEG, PNG, WEBP, GIF | 5 MB |
| `usp-deposit-proofs` | JPEG, PNG, WEBP | 5 MB |
| `usp-identity-documents` | JPEG, PNG, WEBP | 8 MB |
| `usp-university-course` | MP4, WEBM, QuickTime | 2 GB |
| `usp-university-payment-proofs` | JPEG, PNG, WEBP | 10 MB |

Storage upload policies also enforce the relevant owner/conversation/admin boundaries.

## Identity-document privacy — existing item 6 verified, not rebuilt

- `usp-identity-documents` is private, with owner/admin access policies and an 8 MB image-only bucket limit.
- Seller application submission checks object ownership, bucket, MIME metadata, and size on the server.
- Document numbers are normalized and HMAC-SHA256 hashed using the Vault secret `usp_identity_hmac_key`.
- A unique index on `seller_applications.identity_number_hash` prevents duplicate document numbers.
- Admin review generates signed document links with a 300-second expiry.

## XSS, HTTPS, and API keys

- Audited Test UI dynamic HTML sinks. User messages and notification content are rendered as text nodes; dynamic template values use HTML escaping helpers. Niche prompt title/body text uses `textContent`.
- The Test page has a CSP meta policy with `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `upgrade-insecure-requests`, restricted script/connect sources, and `frame-src 'none'`. Supabase connections are restricted to the Test project's HTTPS/WSS origin.
- The 18 inspected Test HTML/JS/CSS/JSON assets contain no service-role key, Supabase secret key, or private-key marker. The browser configuration uses only the public anon key.

## Test data and UI constraints

- Test services remain exactly **90**; 0 retain the legacy category or legacy title phrase; 1 service is categorized as `Other`.
- No legacy `SOMETHING ELSE` label remains in the 18 inspected Test UI/data assets.
- Login remains disabled; Guest/Demo preview notes remain enabled.
- Footer markup matches the pre-Phase-A baseline exactly; no footer changes were made.

## Deferred to LIVE by explicit owner decision

- Login rate limiting, email verification, strong-password enforcement, mandatory Google Authenticator before cash-out, and new-device/address email alerts.
- 24-hour cash-out delay and email confirmation after wallet-address changes.
- Separate admin page/URL with admin login and 2FA.

These authentication-dependent features remain deferred so Test stays in login-off guest-demo mode.
