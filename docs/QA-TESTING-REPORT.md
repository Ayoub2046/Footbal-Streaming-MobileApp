# SomStream — Quality Assurance & Live Supabase Testing Report

**Date:** 2026-12-25  
**Environment:** Live Supabase PostgreSQL (`https://lrwtahissaolbizahafj.supabase.co`) + NestJS API (`http://127.0.0.1:4000/api`) + Next.js Web Admin (`http://127.0.0.1:3000`) + React Native Android Release Build  
**Overall Verdict:** **Release Candidate Passed Automated & Live DB Verification** (External Hormuud SMS, Hormuud EVC Plus Merchant API, and Licensed Commercial IPTV credentials remain pending client provisioning.)

---

## 1. Live Supabase PostgreSQL & ES256 JWKS E2E Verification (`apps/api/test/live-supabase-e2e.mjs`)

Command executed: `node --env-file-if-exists=.env test/live-supabase-e2e.mjs`  
Result: **17 / 17 PASSED (0 failed)**

| # | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| 1 | Health check (`GET /api/health`) | Live Supabase DB + JWKS + SMS status reported | `databaseMode: "supabase-postgresql-live"`, `jwksConfigured: true` | **PASS** |
| 2 | Supabase RLS check (`SUPABASE_PUBLISHABLE_KEY`) | 0 rows returned from `payment_settings`, `audit_logs`, `password_reset_tokens`, `channel_providers` | 0 rows returned on all 4 sensitive tables | **PASS** |
| 3 | Phone-OTP Registration (`POST /api/auth/register`) | Creates real Supabase Auth user + `public.profiles`, hashes OTP, dispatches via SMS service | HTTP 201, verified row directly in Supabase `public.profiles` | **PASS** |
| 4 | Unverified account login guard | Account blocked before Phone OTP verification | HTTP 403 Forbidden | **PASS** |
| 5 | Invalid OTP attempt tracking | Wrong 6-digit OTP rejected & attempts incremented | HTTP 400 with remaining attempts | **PASS** |
| 6 | Valid 6-digit Phone OTP verification | Marks phone verified & issues genuine Supabase `ES256` JWT | HTTP 201, JWT header `alg: "ES256"` verified | **PASS** |
| 7 | Single-use OTP enforcement | Re-submitting same OTP code rejected | HTTP 400 | **PASS** |
| 8 | Phone + Password Login & JWKS Guard (`GET /api/users/me`) | Resolves E.164 phone -> Supabase Auth -> ES256 JWKS verified | HTTP 200, DB profile & authoritative role returned | **PASS** |
| 9 | Session Token Refresh (`POST /api/auth/refresh`) | Rotates Supabase Auth access & refresh tokens | HTTP 201 with fresh tokens | **PASS** |
| 10 | Forgot Password + Reset Password via Phone OTP | Sends SMS OTP, updates Supabase Auth password, login works with new password | HTTP 201, old password replaced & new login succeeded | **PASS** |
| 11 | RBAC Protection on Admin APIs | Customer blocked from `/admin/users`, `/admin/analytics`, `/admin/sms/logs`, `/admin/payment-settings` | HTTP 403 on all 4 admin routes | **PASS** |
| 12 | Super Admin Analytics & SMS Logs | Real DB counts (`source: "supabase_postgresql_live"`) & masked SMS logs | HTTP 200, live counts & SMS logs returned | **PASS** |
| 13 | Admin Movie Create -> Live Mobile Read | New FREE movie appears immediately in `GET /api/movies/free` without APK rebuild | HTTP 201 + immediately present in `/api/movies/free` | **PASS** |
| 14 | Download Entitlement Policy | FREE movie authorized; PREMIUM movie rejected (403); Live TV offline rejected (400) | 201 / 403 / 400 verified | **PASS** |
| 15 | IPTV SSRF Protection + M3U Import (`TEST_CHANNEL`) + Approve | Loopback URL blocked (`BLOCKED`); imported as `UNTESTED`; visible on `/api/channels` after approve | Verified end-to-end | **PASS** |
| 16 | Favorites & Watch History DB Persistence | Persisted in Supabase `public.favorites` & `public.watch_history` | HTTP 201 + verified readback | **PASS** |
| 17 | Hormuud EVC Plus `TEST MODE` + Idempotency + Webhook Security | Duplicate prevented; forged HMAC rejected (401); valid HMAC activates Weekly subscription in Supabase | HTTP 201 / 401 / 201 + `subscription.planCode === "weekly"` | **PASS** |

---

## 2. Mobile Application (`apps/mobile`) Verification

- `npx tsc --noEmit`: **PASS (0 errors)**
- `npm run lint` (`expo lint`): **PASS (0 errors, 1 hook dependency warning)**
- Signed Android Release APK (`releases/android/SomStream-client-release.apk`): verified with `apksigner verify` and secret/localhost scan.

---

## 3. Web Admin Dashboard (`apps/admin`) Verification

- `npm run lint` (`eslint`): **PASS (0 errors)**
- `npm run build` (`next build` Turbopack): **PASS (21/21 routes compiled, including `/sms-logs`, `/m3u-import`, `/evc-settings`, `/audit-logs`)**
- Live HTTP Route Check (`http://127.0.0.1:3000`): HTTP 200 verified across `/`, `/sms-logs`, `/m3u-import`, `/evc-settings`, `/audit-logs`, `/channels`, `/movies`.

---

## 4. Honest Limitations & Pending External Dependencies

1. **Real Hormuud SMS Delivery:** NOT tested against production Hormuud SMS gateway because `HORMUUD_SMS_API_URL`, `HORMUUD_SMS_API_KEY`, and `HORMUUD_SMS_ACCOUNT_ID` have not been supplied yet. Currently runs in clearly labelled `MOCK_SMS_DEV` mode in development and fails closed in production.
2. **Real Hormuud EVC Plus Live Settlement:** NOT tested against live Hormuud merchant servers; currently runs in `TEST MODE` with HMAC webhook verification.
3. **Licensed Commercial Live TV Streams:** Seeded channels clearly separate `TEST_CHANNEL` (development only) vs `LICENSED_CHANNEL` placeholders; commercial broadcast stream URLs require licensed partner credentials.
4. **Physical Android Hardware Test:** Not executed on a physical Android handset in this environment (verified on Android Studio Emulator only).
5. **Migration `0004` SQL Execution:** `supabase/migrations/0004_phone_otp_sms_playlists_and_rls.sql` is authored and committed; run it in the Supabase SQL Editor to promote the automatic fallback storage (`user_metadata` / `password_reset_tokens`) to dedicated `profiles.phone_number`, `otp_verification_logs`, `sms_delivery_logs`, `channel_playlists`, and `playlist_imports` tables.
