# SomStream — Quality Assurance & Verification Report

**Test Date:** December 25, 2026  
**Release Classification:** **Release Candidate (`v1.0.0-RC1`)**  
**Tested Scope:** Mobile Application (`apps/mobile`), Web Admin Dashboard (`apps/admin`), NestJS Backend API (`apps/api`), Database Schema/RLS SQL (`supabase/migrations/`), Signed Android Release APK & AAB (`releases/android/`).

> **Verification Honesty Rule:** Only tests genuinely executed on this environment are marked **PASS**. Items requiring unavailable external services or hardware (physical Android phone, live Hormuud EVC merchant credentials, live hosted Supabase/HTTPS production server) are explicitly marked **NOT EXECUTED / BLOCKED** with clear rationale.

---

## 1. Static Analysis, Type Checking & Build Matrix

| Test ID | Component | Command Executed | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| `BLD-01` | Mobile (`apps/mobile`) | `npx tsc --noEmit` | 0 TypeScript errors | 0 errors (exit 0) | **PASS** |
| `BLD-02` | Mobile (`apps/mobile`) | `npm run lint` (`expo lint`) | 0 lint errors, 0 warnings | 0 errors, 0 warnings (exit 0) | **PASS** |
| `BLD-03` | Web Admin (`apps/admin`) | `npm run lint` (`eslint`) | 0 lint errors | 0 errors (exit 0) | **PASS** |
| `BLD-04` | Web Admin (`apps/admin`) | `npm run build` (`next build` Turbopack) | All routes compile cleanly | 20/20 static pages compiled in 9.3s, TS passed (exit 0) | **PASS** |
| `BLD-05` | Web Admin (`apps/admin`) | `npm start` + HTTP probes (`/`, `/m3u-import`, `/evc-settings`, `/audit-logs`) | HTTP 200 with Tailwind v4 CSS | All 4 routes returned HTTP 200 (28.9–53.3 KB) | **PASS** |
| `BLD-06` | Backend API (`apps/api`) | `npx tsc --noEmit && npm run build` | Clean TypeScript build | 0 errors (exit 0) | **PASS** |
| `BLD-07` | Android Release APK | `.\gradlew.bat assembleRelease` (R8 minify + shrinkResources + PKCS12 signing) | Signed `SomStream-client-release.apk` generated | Built cleanly (`71,145,038 bytes` / `67.85 MB`) | **PASS** |
| `BLD-08` | Android Release AAB | `.\gradlew.bat bundleRelease` | Signed `SomStream-release.aab` generated | Built cleanly (`52,461,068 bytes` / `50.03 MB`) | **PASS** |

---

## 2. Live Backend API, Security, EVC Plus & IPTV Automated Suite (`31 / 31 PASS`)

Executed via `node apps/api/test/production-verification.mjs` against live `http://127.0.0.1:4000/api`:

| Test ID | Category | Test Case | Actual Result & Evidence | Status |
|---|---|---|---|---|
| `SEC-01` | Security Headers | Hardened HTTP headers & stripped `X-Powered-By` | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `HSTS` present; `X-Powered-By` absent | **PASS** |
| `SEC-02` | Brute-Force | 6 consecutive failed logins on single account | 6th attempt returned `429 Too Many Requests` | **PASS** |
| `SEC-03` | Prod Fail-Fast | `NODE_ENV=production` missing secrets (`JWT_SECRET`, `PLAYBACK_SIGNING_SECRET`, `PROVIDER_VAULT_SECRET`) | Aborted startup with `FATAL SECURITY CONFIG` error | **PASS** |
| `SEC-04` | Prod EVC Guard | `NODE_ENV=production` `EvcProviderAdapter` check | `prod_isTestMode=false`; mock `testScenario:'success'` blocked with `ServiceUnavailableException` | **PASS** |
| `AUTH-01` | Auth | Customer registration + `passwordHash` omission | HTTP 201, issued `accessToken` + `refreshToken`, role=`customer`, no hash leak | **PASS** |
| `AUTH-02` | Sessions | Refresh token rotation & replay defense | First refresh rotated tokens; replay of old token returned `401` | **PASS** |
| `AUTH-03` | Sessions | Logout immediate session revocation | Subsequent `GET /api/users/me` with revoked JWT returned `401` | **PASS** |
| `AUTH-04` | Auth | Forgot password + 6-digit reset + session revocation | Password updated; old password returned `401`; new password logged in | **PASS** |
| `AUTH-05` | RBAC | Multi-role seeded authentication | `super_admin`, `content_manager`, Premium & Free customers authenticated | **PASS** |
| `RBAC-01` | RBAC | Customer access to 4 Admin routes | All 4 routes (`/admin/movies`, `/admin/payment-settings`, `/admin/iptv/health-summary`, `/admin/audit-logs`) returned `403` | **PASS** |
| `RBAC-02` | RBAC | Content Manager privilege boundary | Allowed `/admin/movies` (`200`); blocked from Super Admin `PATCH /admin/payment-settings` (`403`) | **PASS** |
| `IDOR-01` | IDOR | Cross-user payment lookup | Customer B requesting Customer A's EVC reference returned `403 Forbidden` | **PASS** |
| `UPL-01` | Uploads | Path traversal filename (`../../etc/passwd.mp4`) | Blocked with `400` + recorded `security.upload_path_traversal_blocked` audit entry | **PASS** |
| `UPL-02` | Uploads | Bad MIME & spoofed EXE magic bytes (`4d5a9000`) | Both rejected with `400 Bad Request` | **PASS** |
| `UPL-03` | Uploads | Valid ISO MP4 `ftyp` header | Returned `201` with HMAC-signed direct-to-storage upload URL | **PASS** |
| `ENT-01` | Entitlements | Free user FREE download vs PREMIUM & Live TV offline | FREE download `201`; PREMIUM download `403`; PREMIUM playback `403`; Live TV offline `400` | **PASS** |
| `ENT-02` | Entitlements | Premium user playback & download authorization | Signed playback URL `201`; signed offline download URL `201` | **PASS** |
| `EVC-01` | EVC Plus | Checkout config & authoritative pricing | Returned merchant `SomStream Media Ltd (252610000000)`, 4 plans, `isTestMode=true` (non-prod) | **PASS** |
| `EVC-02` | EVC Plus | Invalid Somali phone number (`12345`) | Rejected by DTO regex (`400`) | **PASS** |
| `EVC-03` | EVC Plus | Insufficient balance scenario (`TEST MODE`) | Transitioned to `FAILED` (`INSUFFICIENT_BALANCE`), subscription unchanged | **PASS** |
| `EVC-04` | EVC Plus | User cancellation scenario (`TEST MODE`) | Transitioned to `CANCELLED` | **PASS** |
| `EVC-05` | EVC Plus | Provider timeout scenario (`TEST MODE`) | Remained `PENDING` (`PROVIDER_TIMEOUT`) for reconciliation | **PASS** |
| `EVC-06` | EVC Plus | Processor declined scenario (`TEST MODE`) | Transitioned to `FAILED` | **PASS** |
| `EVC-07` | EVC Plus | Duplicate payment protection (`idempotencyKey`) | Second request returned `duplicatePrevented=true` with identical `referenceId` | **PASS** |
| `EVC-08` | EVC Plus | Forged webhook HMAC signature | Rejected with `401 Unauthorized` + logged `payments.evc.webhook_forged_rejected` | **PASS** |
| `EVC-09` | EVC Plus | Tampered amount in signed webhook | Rejected with `400 Bad Request` | **PASS** |
| `EVC-10` | EVC Plus | Wrong merchant ID in signed webhook | Rejected with `400 Bad Request` | **PASS** |
| `EVC-11` | EVC Plus | Delayed signed HMAC webhook + replay idempotency | Verified `SUCCESS`, activated `weekly` plan; replay returned `alreadyActivated=true` | **PASS** |
| `EVC-12` | EVC Plus | Super Admin merchant change + historical snapshot | Updated active receiving number cleanly; prior transaction preserved original snapshot `252610000000` | **PASS** |
| `IPTV-01` | IPTV M3U | Parser metadata, deduplication & SSRF blocking | Parsed 1 valid stream, skipped 1 duplicate, blocked 2 SSRF URLs (`127.0.0.1`, `169.254.169.254`) | **PASS** |
| `IPTV-02` | IPTV M3U | Live fetch `https://iptv-org.github.io/iptv/index.m3u` | Fetched & parsed 5 entries with `DEVELOPMENT/TESTING SOURCE ONLY` notice | **PASS** |
| `IPTV-03` | IPTV Lifecycle | Import -> `UNTESTED` -> Probe -> `ACTIVE` -> `BLOCKED` -> Purge | Hidden while `UNTESTED`, real HTTP probe recorded, public `/api/channels` hid `upstreamChannelKey`, blocked & purged cleanly | **PASS** |
| `AUD-01` | Audit Logs | Super Admin audit trail completeness | 39 recorded audit entries including upload traversal, forged webhook, and merchant settings changes | **PASS** |

---

## 3. Signed Android Release APK Verification & Emulator Smoke Testing

| Test ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| `AND-01` | APK cryptographic signature (`apksigner verify --verbose --print-certs`) | Valid RSA-2048 signature from `SomStream Release` cert | `Verifies` (`APKSIGNER_EXIT=0`, APK Sig Scheme v2, RSA 2048-bit) | **PASS** |
| `AND-02` | AAB signature (`jarsigner -verify -certs`) | Valid signed Play Bundle | `jar verified` (`JARSIGNER_EXIT=0`) | **PASS** |
| `AND-03` | Package identity & manifest (`aapt2 dump badging`) | `com.somstream.mobile`, v1.0.0 (`versionCode=1`), label `SomStream`, no `SYSTEM_ALERT_WINDOW` | Confirmed exact package ID, version, `arm64-v8a` + `x86_64`, dev overlay permission absent | **PASS** |
| `AND-04` | Standalone APK installation (`adb install -r`) on `emulator-5554` (API 37) | Clean install without Metro/Android Studio dev server | `Performing Streamed Install -> Success` (`INSTALL_EXIT=0`) | **PASS** |
| `AND-05` | Cold launch & Splash -> Onboarding render | App launches standalone with zero crashes | Launched `com.somstream.mobile/.MainActivity` (`PID=18268`), `Discover Live TV` onboarding rendered cleanly, 0 `AndroidRuntime`/`ReactNativeJS` errors | **PASS** |
| `AND-06` | Release Hygiene (Welcome & Login UI hierarchy audit) | Zero `Explore Dev Preview` button and zero prefilled demo credentials | Verified via UI hierarchy XML: Welcome shows only `Get Started` & `Sign In`; Login fields are empty | **PASS** |
| `AND-07` | Background/Foreground resume & cold restart | App resumes & restarts cleanly with 0 crashes | Verified via `KEYCODE_HOME` -> relaunch (`RESUME_PID=18268`, 740ms) & `am force-stop` -> cold restart (`RESTART_PID=18774`, 3,359ms); `CRASH_COUNT=0` | **PASS** |
| `AND-08` | Physical Android Device Testing (Phase 11 full 21-point checklist) | Installed & verified on physical Android phone over cellular/Wi-Fi | **NOT PERFORMED** — No authorized physical Android device was attached to the workstation during release testing | **NOT EXECUTED** |

---

## 4. Known Limitations & Remaining Production Blockers

1. **Physical Android Device Testing (`AND-08`):** Must be completed on a physical Android phone before public distribution (including airplane-mode offline playback verification and cellular network handoff).
2. **Official Hormuud EVC Plus Live Credentials & Spec:** Live production EVC Plus payments remain intentionally disabled until Hormuud Telecom supplies official API endpoints, merchant credentials, and webhook HMAC secret.
3. **Production Backend & Supabase Hosting:** `SomStream-client-release.apk` is configured to connect over HTTPS to `https://api.somstream.com`. That domain and a live Supabase PostgreSQL instance with migrations `0001`–`0003` applied must be deployed before end-user login/registration works outside local development.
4. **Commercial Content Licensing & Hardware DRM:** Public `iptv-org` playlists and sample MP4 clips are strictly for development/testing. Production Live TV channels and VOD movies require commercial licensing agreements and, where contractually mandated, an external Widevine/FairPlay DRM license server.
5. **Live Supabase RLS Execution:** Hardened SQL RLS policies and `prevent_profile_self_escalation` trigger are authored in `supabase/migrations/0003_evc_iptv_rbac_security.sql` and must be executed against the live provisioned Supabase instance.
