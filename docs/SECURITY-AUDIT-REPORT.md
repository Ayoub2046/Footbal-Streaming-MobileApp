# SomStream — Full-Stack Security Audit & Verification Report

**Date:** 2026-12-25  
**Scope:** Mobile Application (`apps/mobile`), NestJS Backend (`apps/api`), Web Admin Dashboard (`apps/admin`), Supabase PostgreSQL & Auth (`https://lrwtahissaolbizahafj.supabase.co`), Hormuud SMS & EVC Plus Adapters.

> **Honesty Statement:** No software system can be guaranteed 100% secure. This report documents every control implemented, verified by automated tests, and any remaining operational hardening steps required before commercial launch.

---

## 1. Security Controls Verified

| Control Domain | Implementation | Verification Evidence |
|---|---|---|
| **Supabase Auth & ES256 JWKS** | `JwtAuthGuard` verifies asymmetric `ES256` JWTs locally against `SUPABASE_JWKS_URL` using Node crypto `ieee-p1363` ECDSA P-256 verification and `iss`/`exp` validation. | Live E2E Test #6 & #8 (**PASS**) |
| **Server-Side Authoritative Roles** | `JwtAuthGuard` loads user role from Supabase `public.profiles` + `public.roles` by `auth_user_id`; client-supplied roles are ignored and registration hardcodes `customer`. | Live E2E Test #11 (**PASS** — 403 on all admin routes) |
| **Supabase Row Level Security (RLS)** | Enabled across sensitive tables; trigger `prevent_customer_privilege_escalation` blocks customer updates to `role_id`, `account_status`, and `phone_verified`. | Live E2E Test #2 (**PASS** — 0 rows leaked to `SUPABASE_PUBLISHABLE_KEY`) |
| **Phone OTP Security** | CSPRNG 6-digit codes stored ONLY as salted `SHA-256` hashes; 5-minute TTL; single-use (`used_at`); max 5 attempts; resend cooldown & hourly rate limit; plaintext OTP never logged. | Live E2E Tests #3–#7 & #10 (**PASS**) |
| **Unverified Account Enforcement** | Accounts registered with a phone number receive HTTP 403 on login and protected endpoints until Phone OTP verification completes. | Live E2E Test #4 (**PASS**) |
| **Secrets Isolation** | `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `HORMUUD_SMS_API_KEY`, `EVC_API_KEY`, `EVC_WEBHOOK_SECRET`, `PLAYBACK_SIGNING_SECRET`, `PROVIDER_VAULT_SECRET` exist ONLY in gitignored `apps/api/.env`. Never embedded in mobile/admin bundles or GitHub. | Verified via `.gitignore`, secret scan & APK asset audit |
| **Provider Credentials Encryption** | Third-party channel provider API secrets encrypted with AES-256-GCM using server-only `PROVIDER_VAULT_SECRET`; API responses return masked hints only. | Verified in `crypto.util.ts` & `channels.controller.ts` |
| **IPTV Importer SSRF Protection** | Blocks non-HTTP(S) schemes, loopback (`127.0.0.1`, `localhost`, `::1`), RFC1918 (`10.x`, `192.168.x`, `172.16-31.x`), link-local/cloud metadata (`169.254.x`), and oversized (>5MB) uploads. | Live E2E Test #15 (**PASS** — loopback marked `BLOCKED`) |
| **EVC Plus Payment Security** | Authoritative server-side pricing, idempotency keys, immutable merchant snapshots, timing-safe HMAC webhook verification, amount & merchant mismatch rejection, no EVC PIN collection. | Live E2E Test #17 (**PASS** — forged webhook rejected 401) |
| **File Upload Security** | Filename sanitization blocks `..`, `/`, `\`, null bytes; strict MIME/extension allowlist and magic-byte header signature verification (`ftyp` / `EBML`). | Verified in `movies.controller.ts` & `crypto.util.ts` |

---

## 2. Critical Operational Security Action Items Before Production Launch

1. **Rotate Shared Supabase Keys:** Because the project's Supabase secret/service-role key was shared during interactive setup, rotate `SUPABASE_SECRET_KEY` and legacy `service_role` key in **Supabase Dashboard -> Project Settings -> API** before production deployment.
2. **Apply Migration `0004` in Supabase SQL Editor:** Execute `supabase/migrations/0004_phone_otp_sms_playlists_and_rls.sql` so dedicated RLS-protected tables (`otp_verification_logs`, `sms_delivery_logs`, `channel_playlists`, `playlist_imports`, `user_preferences`, `user_reports`) and `profiles.phone_number` / `phone_verified` columns are active.
3. **Provision Official Hormuud SMS & EVC Plus Credentials:** Populate `HORMUUD_SMS_*` and `EVC_*` in production secret management with `NODE_ENV=production` so mock/test modes are automatically disabled.
4. **TLS & Production API Domain:** Deploy `apps/api` behind HTTPS (`https://api.somstream.com`) with restricted `CORS_ORIGINS` before distributing the final commercial APK.
