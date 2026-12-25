# SomStream — Production Deployment & Operations Guide

**Version:** 1.0.0-RC1  
**Stack:** Supabase PostgreSQL + NestJS Backend API + Next.js Web Admin Dashboard + React Native / Expo Android Application

---

## 1. Prerequisites & Infrastructure Accounts

Before transitioning SomStream from **Release Candidate** to **Live Production**, provision the following external services:

1. **Supabase PostgreSQL Project** (with Point-in-Time Recovery / daily automated backups enabled).
2. **Backend Hosting** (Docker / Render / Railway / AWS ECS / DigitalOcean App Platform) serving the NestJS API over **HTTPS** at `https://api.somstream.com` (or your chosen domain).
3. **Web Admin Hosting** (Vercel / Docker / Cloud Run) serving the Next.js Admin Dashboard over **HTTPS** at `https://admin.somstream.com`.
4. **Object Storage & Streaming CDN** (Cloudflare R2, AWS S3 + CloudFront, or Mux/Cloudflare Stream) for direct pre-signed movie uploads, HLS/DASH adaptive streaming manifests, and authorized offline download files.
5. **Official Hormuud Telecom EVC Plus Merchant Account** — obtain official API documentation, Merchant ID, API Key, Receiving Account Number, and Webhook Secret from Hormuud Telecom Marketing/API Engineering.
6. **Licensed Media & Channel Rights** — commercial broadcasting agreements for Live TV channels and VOD movies/series (never redistribute `iptv-org` test playlists commercially).

---

## 2. Database Deployment (Supabase PostgreSQL & RLS)

Apply the three versioned SQL migrations in strict order using the Supabase SQL Editor or Supabase CLI (`supabase db push`):

1. `supabase/migrations/0001_initial_schema.sql` — Creates all core domain tables, foreign keys, constraints, and indexes.
2. `supabase/migrations/0002_rls_and_seed.sql` — Enables baseline Row-Level Security and seeds subscription plans and categories.
3. `supabase/migrations/0003_evc_iptv_rbac_security.sql` — Adds 5-role RBAC permissions, `user_sessions`, `password_reset_tokens`, `payment_settings`, `payment_events`, immutable merchant snapshot columns on `payments`, IPTV channel lifecycle columns, hardened RLS policies, and the `prevent_profile_self_escalation` PostgreSQL trigger.

### Mandatory Post-Migration RLS Verification
Verify RLS isolation inside Supabase SQL Editor using `SET LOCAL role` and JWT claims:
- Confirm `authenticated` Customer A can SELECT only their own `profiles`, `payments`, `subscriptions`, and `downloads` rows.
- Confirm `authenticated` Customer A **cannot** UPDATE `profiles.role_id`, `profiles.account_status`, or `payments.status` (blocked by RLS and `prevent_profile_self_escalation` trigger).
- Confirm `anon` users can view only published movies and `ACTIVE` enabled channels without seeing provider credentials or private user data.
- Enable **Daily Encrypted Backups** and **Point-in-Time Recovery (PITR)** in Supabase Project Settings -> Database -> Backups.

---

## 3. NestJS Backend API Deployment (`apps/api`)

### Required Production Environment Variables
Store all secrets in your cloud provider's encrypted Secrets Manager — **never commit `.env` files to Git**:

```env
NODE_ENV=production
PORT=4000
CORS_ORIGINS=https://admin.somstream.com,https://somstream.com

# Mandatory Cryptographic Secrets (minimum 32 random bytes each; API refuses startup if missing in production)
JWT_SECRET=<generate-64-char-hex-secret>
PLAYBACK_SIGNING_SECRET=<generate-64-char-hex-secret>
PROVIDER_VAULT_SECRET=<generate-64-char-hex-secret>

# Supabase Server-Side Connection (NEVER expose service-role key to mobile or web clients)
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>

# Media Storage & CDN Bases
STORAGE_UPLOAD_BASE_URL=https://storage.somstream.com/upload
PLAYBACK_CDN_BASE_URL=https://cdn.somstream.com/signed

# Official Hormuud EVC Plus Merchant API Credentials (from Hormuud Telecom)
EVC_API_BASE_URL=<official-hormuud-api-base-url>
EVC_API_KEY=<official-hormuud-api-key>
EVC_MERCHANT_ID=<official-hormuud-merchant-id>
EVC_MERCHANT_NAME=SomStream Media Ltd
EVC_MERCHANT_NUMBER=<official-hormuud-receiving-number>
EVC_WEBHOOK_SECRET=<official-hormuud-webhook-hmac-secret>
```

### Build & Start Commands
```bash
cd apps/api
npm ci
npm run build
NODE_ENV=production node dist/main.js
```

### Activating Official Hormuud EVC Plus Live Integration
1. Complete the request/response payload mapping inside `apps/api/src/payments/evc-provider.adapter.ts` (`initiatePayment` and `queryStatus`) strictly according to the official Hormuud Telecom API specification once received.
2. Configure the six `EVC_*` environment variables on the backend server.
3. Register your HTTPS webhook endpoint (`https://api.somstream.com/api/payments/evc/webhook`) with Hormuud Telecom.
4. Confirm in `GET /api/payments/evc/checkout-config` that `isTestMode` is `false`.
5. Run a live low-value ($0.01–$1.00) end-to-end transaction test on a physical device and verify webhook signature validation, subscription activation, and audit logs before opening public checkout.

---

## 4. Next.js Web Admin Dashboard Deployment (`apps/admin`)

### Environment Variables
```env
NEXT_PUBLIC_API_URL=https://api.somstream.com
```
*(Never place `SUPABASE_SERVICE_ROLE_KEY` or `EVC_API_KEY` in `apps/admin`.)*

### Build & Start Commands
```bash
cd apps/admin
npm ci
npm run lint
npm run build
npm start
```
> **Important Note on Tailwind CSS v4:** Retain `turbopack.rules["*.css"]` (`@tailwindcss/turbopack`) in `apps/admin/next.config.ts`. Removing it disables compiled utility styles in Next.js 16.5 Turbopack builds.

### First-Login Admin Hygiene
Immediately change all seeded demo passwords (`admin@somstream.demo`, `content@somstream.demo`) or remove demo seed accounts in production before public launch.

---

## 5. Android Signed Release Build Procedure (`apps/mobile`)

### Signing Keystore Storage Policy
- The release keystore (`somstream-release.keystore`, RSA-2048 PKCS12, alias `somstream-release`) is stored **outside the Git repository** at `D:\SomStream-Keys\somstream-release.keystore` on the build workstation.
- **Backup Requirement:** Copy `somstream-release.keystore` and its password to an encrypted offline vault / enterprise password manager. Losing the upload/signing key prevents future updates to the same `com.somstream.mobile` package on user devices and Google Play.

### Rebuilding Signed APK & AAB for a Custom Production API URL
```powershell
cd apps\mobile
$env:EXPO_PUBLIC_API_URL = "https://api.somstream.com"
$env:NODE_ENV = "production"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:SOMSTREAM_RELEASE_STORE_FILE = "D:\SomStream-Keys\somstream-release.keystore"
$env:SOMSTREAM_RELEASE_KEY_ALIAS = "somstream-release"
$env:SOMSTREAM_RELEASE_STORE_PASSWORD = "<read-from-secure-vault>"
$env:SOMSTREAM_RELEASE_KEY_PASSWORD = "<read-from-secure-vault>"

cd android
.\gradlew.bat assembleRelease bundleRelease --no-daemon
```

Output locations:
- Signed APK: `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` (delivered as `releases/android/SomStream-client-release.apk`)
- Signed AAB (Google Play): `apps/mobile/android/app/build/outputs/bundle/release/app-release.aab` (delivered as `releases/android/SomStream-release.aab`)
