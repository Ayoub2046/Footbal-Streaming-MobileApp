# SomStream — Project Implementation & Inspection Report

**Inspection Date:** December 25, 2026  
**Workspace Root:** `C:\Users\MAQSUD\Documents\footbla appliications`  
**Audit Scope:** `apps/mobile` (React Native / Expo), `apps/admin` (Next.js), `apps/api` (NestJS), `supabase/migrations` (PostgreSQL), and local Android Studio build environment.

---

## 1. Repository Architecture & Current Status

| Module | Stack | TypeScript Check | Current State |
|---|---|---|---|
| `apps/mobile` | React Native `0.88.2`, Expo SDK `58.1.5`, Expo Router, Expo Video, Expo FileSystem, Expo SecureStore | PASS (`tsc --noEmit` exit 0) | Complete 27-screen UI running on Android emulator (`emulator-5554`); currently powered by local mock data and simulated downloads/payments |
| `apps/admin` | Next.js `16.5.3` (Turbopack), React `19.3.1`, Tailwind CSS `4.3.3`, Lucide icons | PASS (`tsc --noEmit` exit 0) | Complete 14-route dark dashboard running on `http://localhost:3000`; currently uses client-side React state with a stubbed Phase 3 API client |
| `apps/api` | NestJS `11.1`, TypeScript `5.8`, `class-validator`, `@supabase/supabase-js` | PASS (`tsc --noEmit` exit 0) | Core catalog, auth, RBAC, signed playback/download auth, and admin routes running on `http://127.0.0.1:4000/api` with local seeded store |
| `supabase/migrations` | PostgreSQL DDL + RLS | Verified SQL files | 21 core tables + `sports_matches` + `audit_logs` defined in `0001_initial_schema.sql` & `0002_rls_and_seed.sql` |

---

## 2. Completed Features (Verified in Repository)

### Mobile Application (`apps/mobile`)
- Brand design system (`#080B18`, `#11162A`, `#171D35`, `#7C3AED`, `#2563EB`, `#22C55E`, `#EF4444`) with dark/light theme toggle and English/Somali translations.
- 5-tab navigation (`Home | Live TV | Movies | Sports | Profile`) + 22 stack routes covering Splash, 3-page Onboarding, Welcome, Login, Register, Forgot Password, Verify Email, Reset Password, Movie/Series/Match details, Free Movies, Downloads, Search, Favorites, Notifications, Watch History, Edit Profile, Change Password, Settings, Subscription, Help, About, and Legal.
- Video player (`app/player.tsx`) using `expo-video` with play/pause, interactive tap-to-seek, `-10s/+10s`, volume levels, fullscreen, PiP request, live caption overlay, quality/audio/speed pickers, reconnect/error states, and automatic watch-history recording.

### Web Admin Dashboard (`apps/admin`)
- Dark desktop-first shell matching approved SomStream UI with global search, notification feed, role preview, KPI cards, interactive SVG activity chart, and quick movie upload dropzone.
- Management UIs for Dashboard, TV Channels, Channel Providers, Movies, Series, Episodes, Movie Uploads (chunked upload/encoding simulation), Sports, Users, Subscriptions, Payments, Analytics, Notifications, and Settings.

### Backend API & Database (`apps/api` & `supabase/migrations`)
- 21 required tables + `sports_matches` & `audit_logs`, plus baseline RLS policies.
- Global JWT Bearer guard, `@Roles(...)` RBAC guard, `ValidationPipe` DTO validation, `scrypt` password hashing, HMAC-SHA256 signed playback/upload URLs, and AES-256-GCM encryption for channel provider secrets.
- Verified endpoints for catalog (`/api/channels`, `/api/movies`, `/api/movies/free`, `/api/series`, `/api/sports/matches`), user profile & downloads (`/api/users/me`, `/api/users/me/downloads`), authorization (`/api/playback/authorize`, `/api/downloads/authorize`), and admin actions.

---

## 3. Partially Implemented Features

1. **Mobile ↔ Backend Integration (`apps/mobile`):** `src/services/api/client.ts` defines endpoints, but screens read `MOCK_CHANNELS`, `MOCK_MOVIES`, `MOCK_SERIES`, `MOCK_MATCHES`, and `AppContext` simulates sign-in/downloads locally rather than calling the live NestJS API when configured.
2. **Real Offline Media Storage (`apps/mobile`):** Downloads UI and entitlement rules exist, but files are not yet persisted into app-private storage via `expo-file-system` for genuine airplane-mode offline playback.
3. **Web Admin ↔ Backend Integration (`apps/admin`):** `src/services/apiClient.ts` exists, but admin pages mutate local state rather than persisting to `apps/api`.
4. **Database Schema & RLS (`supabase/migrations`):** Missing dedicated `permissions`, `payment_events`, `payment_settings`, `user_sessions` (refresh/revocation), channel lifecycle states (`ACTIVE/OFFLINE/UNTESTED/BLOCKED/NEEDS_REVIEW`), channel `language`, and immutable merchant snapshots on `payments`.
5. **RBAC Role Alignment:** Current roles use `channel_ops` and `moderator`; production spec requires `super_admin`, `admin`, `content_manager`, `support_agent`, and `customer` (while maintaining backwards-compatible mappings).

---

## 4. Missing Features Required for Production & Client APK Delivery

1. **Hormuud EVC Plus Payment Architecture (Phase 5):**
   - Modular payment provider adapter with states (`CREATED`, `PENDING`, `SUCCESS`, `FAILED`, `CANCELLED`, `EXPIRED`, `REFUNDED`).
   - Idempotency key enforcement, duplicate payment guard, transaction expiration, HMAC webhook signature validation, amount/merchant verification, reconciliation, and configurable Super Admin EVC merchant settings (with audit trail & historical transaction snapshot preservation).
   - Mobile EVC Plus subscription checkout screen (phone input, authoritative backend price, merchant details, status polling, payment history) strictly respecting TEST MODE vs Production rules (no mock payment success in production).
2. **IPTV-org M3U Importer & Channel Health Engine (Phase 6):**
   - Full M3U/EXTM3U parser for `https://iptv-org.github.io/iptv/index.m3u` extracting name, stream URL, country, category/group-title, logo, and language.
   - Real HTTP/HLS playlist validator (URL syntax, status code, content-type, `#EXTM3U` manifest verification, timeout, duplicate detection) with channel states (`ACTIVE`, `OFFLINE`, `UNTESTED`, `BLOCKED`, `NEEDS_REVIEW`).
   - Admin M3U Import & Channel Health Monitoring pages + Mobile Live TV language filter and backend-driven approved channel feed.
3. **Backend Security Hardening & Complete CRUD (Phase 3 & Phase 8):**
   - HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `X-XSS-Protection`, disabled `X-Powered-By`).
   - Login rate limiting & brute-force lockout protection.
   - Refresh token rotation & session revocation (`POST /api/auth/refresh`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`).
   - Request payload size limits, path traversal protection, and file magic-byte/MIME validation.
   - Full backend APIs for Favorites, Watch History, Notifications, Payment History, Series/Episodes CRUD, and Categories CRUD.
4. **Release Hygiene & Signed Android Build (Phase 10 & Phase 11):**
   - Native Android project generation (`expo prebuild --platform android`), release keystore generation (stored outside Git), Gradle release signing (`SomStream-client-release.apk` & `SomStream-release.aab`), `apksigner verify` validation, and removal of dev/demo shortcuts in production release configuration.
   - Comprehensive automated tests (unit, integration, EVC adapter, M3U parser, security/IDOR/RBAC) and full handover documentation (`SECURITY-AUDIT-REPORT.md`, `QA-TESTING-REPORT.md`, `DEPLOYMENT-GUIDE.md`, `CLIENT-INSTALLATION-GUIDE.md`, `releases/Release-build-notes.md`).

---

## 5. Security Concerns Identified During Inspection

| Severity | Finding | Location |
|---|---|---|
| **High** | Hardcoded fallback JWT/HMAC signing secrets in `crypto.util.ts` could run if production env vars are missing | `apps/api/src/common/crypto.util.ts` |
| **High** | No login brute-force rate limiting or session revocation table | `apps/api/src/auth/` |
| **High** | Missing HTTP security headers and explicit JSON body size limits | `apps/api/src/main.ts` |
| **High** | Mobile Welcome screen contains `Explore Demo Mode` and Login pre-fills demo credentials; must be gated out of production builds | `apps/mobile/app/welcome.tsx`, `app/(auth)/login.tsx` |
| **Medium** | `supabase/migrations/0002_rls_and_seed.sql` does not yet include explicit `DENY` / restrictive user-own policies on `subscriptions`, `payments`, `payment_events`, `payment_settings`, `notifications`, and `devices` | `supabase/migrations/0002_rls_and_seed.sql` |
| **Medium** | `apps/mobile` currently uses mock local streams instead of fetching signed URLs from backend authorization endpoints | `apps/mobile/app/player.tsx` |

---

## 6. Environment & Android Build Toolchain Findings

- **Connected Android Emulator:** `emulator-5554` (`Medium Phone API 37.0`, `x86_64`) online. No physical USB Android device is currently authorized.
- **Java / Signing:** Android Studio JBR provides OpenJDK `25.0.4` and `keytool.exe` at `C:\Program Files\Android\Android Studio\jbr\bin\`.
- **Android SDK:** `platforms/android-37.0` and `build-tools/36.0.0` (includes `apksigner.bat`) installed at `%LOCALAPPDATA%\Android\Sdk`.
- **Disk Space Constraint:** `C:` has **6.68 GB free** (`D:` has **9.90 GB free**). During Phase 10 native Android Gradle builds, we should point `GRADLE_USER_HOME` / temporary caches appropriately and avoid redundant artifacts to keep `C:` healthy.

---

## 7. Prioritized Implementation Sequence

1. **Database & Backend Core Hardening (Phase 3):** Add migration `0003_evc_iptv_rbac_security.sql` (`permissions`, `payment_events`, `payment_settings`, `user_sessions`, channel states/language, strict RLS), security headers, login rate-limiting, refresh/logout/password-reset, full user CRUD (favorites, watch history, notifications, categories, series/episodes), and 5 production RBAC roles.
2. **Hormuud EVC Plus Payment Engine (Phase 5):** Implement modular EVC adapter, full state machine, idempotency, webhook signature verification, merchant settings API with audit history, and automated 12-scenario test suite.
3. **IPTV-org M3U Importer & Stream Validator (Phase 6):** Implement M3U parser, real HTTP/HLS stream health validator, channel approval lifecycle (`ACTIVE/OFFLINE/UNTESTED/BLOCKED/NEEDS_REVIEW`), and admin import endpoints.
4. **Web Admin Full Integration (Phase 4):** Add M3U Playlist Importer, Channel Health Monitoring, EVC Merchant Settings, Security Audit Logs, Categories, and live NestJS API synchronization with real admin JWT authentication.
5. **Mobile Full Integration & Real Offline Engine (Phase 2 & Phase 7):** Connect mobile auth, catalog, live TV (with language filter & backend approved channels), sports, EVC Plus checkout + payment history, real `expo-file-system` offline downloads + offline playback, and production release gating (no demo login/mock payments in release).
6. **Security Audit & QA Testing (Phases 8 & 9):** Run automated security, RBAC, IDOR, EVC, M3U, upload, and build tests; remediate findings; write `docs/SECURITY-AUDIT-REPORT.md` and `docs/QA-TESTING-REPORT.md`.
7. **Signed Android APK & AAB + Handover Docs (Phases 10–12):** Generate external release keystore, configure Gradle release signing, build & verify `releases/android/SomStream-client-release.apk` and `releases/android/SomStream-release.aab`, install & smoke-test the signed APK on `emulator-5554`, and write `docs/DEPLOYMENT-GUIDE.md`, `docs/CLIENT-INSTALLATION-GUIDE.md`, and `releases/Release-build-notes.md`.
