# SomStream — Complete Security Audit Report

**Audit Date:** December 25, 2026  
**Scope:** Mobile Application (`apps/mobile`), NestJS Backend API (`apps/api`), Next.js Web Admin Dashboard (`apps/admin`), and Supabase PostgreSQL Schema & Row-Level Security (`supabase/migrations/`).  
**Classification:** Pre-Release Security Assessment (Release Candidate)

> **Security Posture Notice:** No complex full-stack application can be claimed to be 100% secure. This report documents the concrete security controls implemented, vulnerabilities discovered and remediated during this audit, automated test evidence, and remaining operational hardening prerequisites required before production launch.

---

## 1. Executive Summary

| Metric | Result |
|---|---|
| Audit Domains Covered | 20 / 20 (Auth, AuthZ/RBAC, IDOR, RLS, API Hardening, Admin Access, EVC Plus Payments, Webhooks, Uploads, Playback/Download AuthZ, Network, Env/Secrets, Dependencies, Privacy, Sessions, Backup/Recovery) |
| Critical Vulnerabilities Found & Fixed | **2** (Hardcoded fallback signing secrets in prod; unverified mock payment path risk) |
| High Vulnerabilities Found & Fixed | **5** (Missing login brute-force lockout, missing session revocation/refresh rotation, DTO partial-`PATCH` `undefined` overwrite DoS/integrity flaw, missing SSRF guard on M3U URLs, missing file-header magic-byte & path-traversal upload checks) |
| Medium Findings Remediated | **3** (Missing HTTP security headers, un-gated dev preview shortcut in mobile Welcome/Login, missing PostgreSQL self-escalation trigger on `profiles.role_id`) |
| Open Transitive Advisories (Triaged) | **2 High / 7 Moderate** in `apps/mobile` (`domutils` / `css-what` via `react-native-svg`, `minimatch` via `expo`, `uuid` via `@expo/ngrok`); **0** in `apps/api` and **0** in `apps/admin` |
| Client-Side Secret Exposure Scan | **0 leaks** across `apps/mobile` and `apps/admin` |
| Automated Security Verification Suite | **31 / 31 PASSED** (`apps/api/test/production-verification.mjs`) |

---

## 2. Detailed Findings, Remediation, and Retest Evidence

### Finding SEC-F01 — Production Fallback Secrets Risk
- **Severity:** Critical
- **Affected Component:** `apps/api/src/common/crypto.util.ts`
- **Evidence:** Prior baseline allowed default development secrets for JWT signing, signed media URLs, and AES-256-GCM provider credential encryption without enforcing environment variable presence when `NODE_ENV=production`.
- **Remediation:** Implemented fail-fast `resolveSecret()` enforcement requiring `JWT_SECRET`, `PLAYBACK_SIGNING_SECRET`, and `PROVIDER_VAULT_SECRET` (minimum 16 characters) in production; application aborts startup if any secret is missing.
- **Retest Result:** **PASS** — Executing `NODE_ENV=production` without any of `JWT_SECRET`, `PLAYBACK_SIGNING_SECRET`, or `PROVIDER_VAULT_SECRET` threw `FATAL SECURITY CONFIG` immediately at module load.

### Finding SEC-F02 — Mock Payment Success Prevention in Production
- **Severity:** Critical
- **Affected Component:** `apps/api/src/payments/evc-provider.adapter.ts`, `apps/api/src/payments/payments.service.ts`
- **Evidence:** Simulated payment testing (`testScenario`) must never succeed or activate subscriptions in production deployments.
- **Remediation:**
  1. `EvcProviderAdapter.isTestMode` strictly returns `false` whenever `NODE_ENV === 'production'`.
  2. `initiateEvcPayment()` throws `400 Bad Request` if `testScenario` is supplied in production, and `EvcProviderAdapter` throws `503 Service Unavailable` if live Hormuud credentials are absent.
  3. Subscriptions only activate via backend-verified `finalizeVerifiedSuccess()` after HMAC signature, authoritative amount, currency, merchant snapshot, and expiration checks pass.
- **Retest Result:** **PASS** — Verified `prod_isTestMode=false` and `initiatePayment(..., testScenario:'success')` rejected with `ServiceUnavailableException` under `NODE_ENV=production`; verified `EVC-08` (forged signature `401`), `EVC-09` (tampered amount `400`), `EVC-10` (wrong merchant `400`), and `EVC-11` (valid signed webhook + idempotent replay `201`).

### Finding SEC-F03 — Partial `PATCH` DTO Undefined Overwrite Flaw (Discovered During Live Audit)
- **Severity:** High
- **Affected Component:** `apps/api/src/payments/payments.service.ts`, `apps/api/src/movies/movies.controller.ts`, `apps/api/src/channels/channels.controller.ts`, `apps/api/src/users/users.controller.ts`
- **Evidence:** During live test `EVC-12`, sending a partial `PATCH /api/admin/payment-settings` containing only `{ "merchantReceivingNumber": "..." }` caused NestJS `ValidationPipe({ transform: true })` to materialize omitted `@IsOptional()` properties as `undefined`, overwriting `merchantBusinessName`, `merchantId`, and `merchantStatus` with `undefined` and causing a denial-of-service (`503 EVC Plus merchant checkout is temporarily paused`) on subsequent checkouts (`EVC-03`).
- **Remediation:** Stripped all `undefined` entries (`Object.entries(dto).filter(([, v]) => v !== undefined)`) before merging partial updates in `updateMerchantSettings`, `updateMovie`, `updateMediaAssetStatus`, `updateChannel`, and `updatePlan`.
- **Retest Result:** **PASS** — Re-ran full 31-test suite (`EVC-01` through `EVC-12`); partial update modified only `merchantReceivingNumber` while keeping `merchantStatus='active'`, `merchantBusinessName`, and `merchantId` intact and preserving historical transaction merchant snapshots.

### Finding SEC-F04 — Brute-Force Login Protection, Refresh Rotation, and Immediate Session Revocation
- **Severity:** High
- **Affected Component:** `apps/api/src/auth/auth.service.ts`, `apps/api/src/auth/jwt-auth.guard.ts`, `supabase/migrations/0003_evc_iptv_rbac_security.sql`
- **Evidence:** Initial Phase 3 API issued long-lived stateless JWTs without refresh token rotation, server-side session revocation on logout/password reset, or per-account brute-force lockout.
- **Remediation:**
  1. Reduced access token TTL to 2 hours with embedded `sid` session identifier checked by `JwtAuthGuard` against active non-revoked sessions.
  2. Added opaque hashed refresh tokens with single-use rotation (`POST /api/auth/refresh`); replaying an already-rotated token returns `401`.
  3. Added `POST /api/auth/logout` and password reset session revocation across all user sessions.
  4. Added per-email/IP failed login throttling (5 failed attempts -> 15-minute lockout returning `429 Too Many Requests`).
- **Retest Result:** **PASS** — Verified by `AUTH-01`, `AUTH-02`, `AUTH-03`, `AUTH-04`, and `SEC-02`.

### Finding SEC-F05 — File Upload Path Traversal, Spoofed Extensions, and MIME Bypass Risk
- **Severity:** High
- **Affected Component:** `apps/api/src/movies/movies.controller.ts`, `apps/api/src/common/crypto.util.ts`
- **Evidence:** Direct-to-storage video upload requests must reject directory traversal characters (`../`), disallowed MIME types, and executables disguised as `.mp4`.
- **Remediation:** Implemented `sanitizeSafeFilename()` (rejects `..`, `/`, `\`, null bytes, and logs `security.upload_path_traversal_blocked`), strict video MIME whitelist (`video/mp4`, `video/quicktime`, `video/x-matroska`, `video/webm`), `verifyFileHeaderHex()` magic-byte verification (MP4 `ftyp`, MKV/WEBM EBML `1a45dfa3`), and generated isolated `raw-uploads/<assetId>/<safeName>` storage keys with HMAC-signed pre-signed URLs.
- **Retest Result:** **PASS** — Verified by `UPL-01` (`../../etc/passwd.mp4` -> `400` + audit entry), `UPL-02` (bad MIME & MZ executable header `4d5a9000` -> `400`), and `UPL-03` (valid ISO MP4 `ftyp` header -> `201`).

### Finding SEC-F06 — SSRF Risk in Remote M3U Playlist Fetching & Stream Probing
- **Severity:** High
- **Affected Component:** `apps/api/src/iptv/iptv-parser.service.ts`
- **Evidence:** Allowing administrators to pass arbitrary playlist or stream URLs without egress filtering could allow Server-Side Request Forgery (SSRF) against internal services (`127.0.0.1`) or cloud instance metadata (`169.254.169.254`).
- **Remediation:** Implemented `isSafePublicStreamUrl()` blocking non-HTTP(S) schemes, loopback (`localhost`, `127.0.0.1`, `::1`, `0.0.0.0`), RFC1918 private ranges (`10.x`, `172.16-31.x`, `192.168.x`), link-local/cloud metadata (`169.254.x`), and `.internal`/`.local` hostnames.
- **Retest Result:** **PASS** — Verified by `IPTV-01`: loopback and AWS metadata URLs in an M3U payload were stripped (`invalidUrlCount=2`).

### Finding SEC-F07 — IDOR, RBAC Enforcement, and Supabase RLS Hardening
- **Severity:** High
- **Affected Component:** `apps/api/src/payments/payments.service.ts`, `apps/api/src/auth/roles.guard.ts`, `supabase/migrations/0003_evc_iptv_rbac_security.sql`
- **Evidence:** Sensitive admin endpoints, customer payments, and Supabase profile role updates must enforce least privilege server-side and at the database layer.
- **Remediation:**
  1. Enforced 5-role backend RBAC (`super_admin`, `admin`, `content_manager`, `support_agent`, `customer`) via global `JwtAuthGuard` + `RolesGuard`; Super Admin alone can modify EVC merchant settings.
  2. Added ownership check on `GET /api/payments/evc/status/:referenceId` preventing cross-user lookups (IDOR).
  3. Added hardened RLS policies across `profiles`, `payments`, `payment_events`, `payment_settings`, `subscriptions`, `downloads`, `user_sessions`, `audit_logs`, plus a PostgreSQL `BEFORE UPDATE` trigger (`prevent_profile_self_escalation`) preventing non-service-role clients from altering `role_id` or `account_status`.
- **Retest Result:** **PASS** — Verified by `RBAC-01` (customer -> `403` on 4 admin routes), `RBAC-02` (content_manager -> `200` on movies, `403` on EVC settings), `IDOR-01` (customer B -> `403` on customer A's payment). Note: Live Supabase PostgreSQL RLS execution awaits provisioning a live Supabase project instance (documented in blockers).

### Finding SEC-F08 — HTTP Security Headers, Request Size Limits, & Dev-Only Mobile Shortcuts
- **Severity:** Medium
- **Affected Component:** `apps/api/src/common/security.middleware.ts`, `apps/api/src/main.ts`, `apps/mobile/app/welcome.tsx`, `apps/mobile/app/(auth)/login.tsx`
- **Evidence:** Baseline API exposed `X-Powered-By`, lacked strict security headers, and baseline mobile screens showed a development preview bypass button and pre-filled demo credentials unconditionally.
- **Remediation:**
  1. Added `securityHeadersMiddleware` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Strict-Transport-Security`, removes `X-Powered-By`) + sliding-window IP rate limiter + `1mb` JSON payload cap.
  2. Gated mobile `Explore Dev Preview` and demo credential pre-fill strictly behind `__DEV__` so release builds ship with clean authentication screens and no dev bypasses.
- **Retest Result:** **PASS** — Verified by `SEC-01` and mobile release build inspection.

### Finding SEC-F09 — Transitive Dependency Vulnerability Scan (`npm audit --omit=dev`)
- **Severity:** Low / Medium (Triaged — Non-Exploitable in Current Usage)
- **Affected Component:** `apps/mobile/package.json` (`react-native-svg` -> `css-select` -> `domutils`, `expo` -> `@expo/fingerprint` -> `minimatch`, `@expo/ngrok` -> `uuid`)
- **Evidence:**
  - `apps/api`: **0 vulnerabilities** (`0 critical, 0 high, 0 moderate, 0 low`).
  - `apps/admin`: **0 vulnerabilities** (`0 critical, 0 high, 0 moderate, 0 low`).
  - `apps/mobile`: **0 critical, 2 high, 7 moderate** (`domutils <=4.0.2` quadratic/recursion DoS on deeply nested untrusted HTML/SVG documents; `css-what` selector DoS; `minimatch` ReDoS; `uuid` buffer bounds in dev tunnel `@expo/ngrok`).
- **Triage & Remediation Guidance:** SomStream mobile never parses untrusted external SVG/HTML strings with `react-native-svg`/`domutils` (only static compiled `<SomStreamLogo />` JSX primitives) and does not bundle `@expo/ngrok` in production APKs. Running `npm audit fix --force` would downgrade `expo` to `52.0.49` and `react-native-svg` to `10.0.0`, breaking React Native `0.88.2` / Expo SDK `58`. Track upstream `react-native-svg` and Expo SDK patch releases to resolve cleanly without breaking ABI compatibility.

---

## 3. Secret Exposure & Network Hygiene Audit

- **Static Scan (`apps/mobile` & `apps/admin`):** Searched all TypeScript/TSX files for `SUPABASE_SERVICE_ROLE_KEY`, `EVC_API_KEY`, `EVC_WEBHOOK_SECRET`, private key headers, and dev secret literals. **Result: 0 matches.**
- **Mobile Token Storage:** Access and refresh tokens stored using `expo-secure-store` (Android Keystore / iOS Keychain) via `apps/mobile/src/services/storage/secureStorage.ts`; plain-text passwords are never stored.
- **Android Network Security:** Release build targets `https://api.somstream.com` (configurable via `EXPO_PUBLIC_API_URL`) with minimal Android permissions (`INTERNET`, `ACCESS_NETWORK_STATE`).
- **Database Backup & Recovery Guidance:** Production Supabase PostgreSQL must enable Point-in-Time Recovery (PITR) and automated daily encrypted backups; documented in `docs/DEPLOYMENT-GUIDE.md`.

---

## 4. Residual Risks & Pre-Production Security Checklist

Before transitioning from **Release Candidate** to **Production Live**:
1. Provision production Supabase project, apply migrations `0001`–`0003`, and execute live PostgreSQL RLS role tests (`anon`, `authenticated` customer A/B, `super_admin`).
2. Configure production backend environment variables via a secrets manager (`JWT_SECRET`, `PLAYBACK_SIGNING_SECRET`, `PROVIDER_VAULT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGINS`, official Hormuud `EVC_*` credentials).
3. Replace local in-memory rate limiting with Redis-backed rate limiting if deploying multiple NestJS replicas.
4. Integrate an external Widevine/FairPlay DRM license server if commercial movie studio contracts mandate hardware-backed DRM beyond app-private sandbox storage.
5. Configure DNS rebinding protection at the egress proxy if admins can supply untrusted M3U playlist domains.
