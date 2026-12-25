# SomStream — Full-Stack Streaming Platform

**Watch. Enjoy. Be Together.**

SomStream is a production-architected multi-platform streaming solution for **Live TV, Sports, Movies, Series, and Offline Free Movie Downloads**, built around **Supabase PostgreSQL & Supabase Auth (ES256 JWKS)**, a **NestJS Backend API**, a **Next.js Web Admin Dashboard**, and a **React Native (Expo) Android/iOS Mobile App**.

---

## Architecture Overview

| Component | Path | Technology |
|---|---|---|
| Mobile Application | `apps/mobile` | React Native, Expo, Expo Router, TypeScript, Expo Video |
| Backend API | `apps/api` | NestJS 11, TypeScript, Supabase JS, ES256 JWKS, Hormuud SMS & EVC Plus Adapters |
| Web Admin Dashboard | `apps/admin` | Next.js 16 (Turbopack), Tailwind CSS v4, TypeScript |
| Database & RLS | `supabase/migrations` | Supabase PostgreSQL (`0001`–`0004`) with Row Level Security |
| Signed Android Releases | `releases/android` | Signed Release APK & Release Notes (keystore kept outside Git) |

---

## Key Capabilities

- **Central Supabase PostgreSQL Persistence:** Users, roles, subscriptions, movies, series, episodes, channels, providers, favorites, watch history, downloads, playback entitlements, payments, notifications, and audit logs are stored and queried directly in Supabase PostgreSQL.
- **Supabase Auth + ES256 JWKS + Phone-Based OTP:**
  - Registration requires Full Name, Email, E.164 Phone Number (`+252...` or international), and Password.
  - 6-digit CSPRNG OTPs are hashed with per-OTP random salt (`SHA-256`) — **never stored plaintext and never logged** — with 5-minute TTL, single-use invalidation, max 5 attempts, and resend rate limiting.
  - Login supports **Email + Password** or **Phone Number + Password**; unverified accounts are blocked until Phone OTP verification succeeds.
  - Forgot Password resets via Phone SMS OTP through Supabase Auth Admin API.
- **Hormuud SMS Gateway (`apps/api/src/modules/sms/`):** Clean provider interface with `HormuudSmsProvider` (env-driven) and `DevMockSmsProvider` (`MOCK_SMS_DEV` in non-production, fail-closed in production).
- **Live TV & M3U Playlist Management:** SSRF-protected M3U/M3U8 parser, stream probe validator, explicit **`TEST CHANNEL`** vs **`LICENSED CHANNEL`** distinction, and Admin approval workflow before channels appear on mobile.
- **Free Movies & Authorized Offline Downloads:** Dedicated *FREE MOVIES — Watch Without Subscription* section with backend entitlement checks and real native local storage downloads.
- **Hormuud EVC Plus Payment Architecture:** Full state machine (`CREATED` -> `PENDING` -> `SUCCESS`/`FAILED`/`EXPIRED`), idempotency keys, immutable merchant snapshots, HMAC webhook verification, and `TEST MODE` clearly labelled until official Hormuud merchant credentials are provided.

---

## Quick Start

### 1. Database Migrations & Seed
1. Run `supabase/migrations/0001_initial_schema.sql`, `0002_rls_and_seed.sql`, `0003_evc_iptv_rbac_security.sql`, and `0004_phone_otp_sms_playlists_and_rls.sql` in the **Supabase SQL Editor**.
2. Copy `.env.example` templates into gitignored local files:
   - `apps/api/.env` (server-side secrets ONLY — never commit)
   - `apps/admin/.env.local` (`NEXT_PUBLIC_*` ONLY)
   - `apps/mobile/.env` (`EXPO_PUBLIC_*` ONLY)
3. Seed initial Auth users & catalog into Supabase:
   ```bash
   cd apps/api
   npm install
   node --env-file-if-exists=.env scripts/seed-supabase.mjs
   ```

### 2. Run Backend API (Port 4000)
```bash
cd apps/api
npm run build
npm start
```

### 3. Run Live Supabase E2E Verification Suite
```bash
cd apps/api
node --env-file-if-exists=.env test/live-supabase-e2e.mjs
```

### 4. Run Web Admin Dashboard (Port 3000)
```bash
cd apps/admin
npm install
npm run build
npm start
```

### 5. Run Mobile App
```bash
cd apps/mobile
npm install
npx expo start --android
```

---

## Documentation
- [Project Implementation Report](docs/PROJECT-IMPLEMENTATION-REPORT.md)
- [Security Audit Report](docs/SECURITY-AUDIT-REPORT.md)
- [QA & Live Testing Report](docs/QA-TESTING-REPORT.md)
- [Deployment Guide](docs/DEPLOYMENT-GUIDE.md)
- [Client Installation Guide](docs/CLIENT-INSTALLATION-GUIDE.md)
- [Release Build Notes](releases/Release-build-notes.md)
