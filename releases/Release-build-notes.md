# SomStream — Android Release Build Notes (v1.0.0-RC2)

**Build Date:** 2026-12-25  
**Release Classification:** **Release Candidate (`v1.0.0-RC2`)**  
**Artifact Path:** `releases/android/SomStream-client-release.apk`  
**Artifact Size:** `71,160,818 bytes` (~67.86 MB)  
**Application ID:** `com.somstream.mobile`  
**Version:** `1.0.0` (`versionCode: 1`)  
**ABIs Included:** `arm64-v8a`, `x86_64`

---

## Cryptographic Signature Verification (`apksigner verify`)
- **Verified:** `true` (APK Signature Scheme v2)
- **Signer DN:** `CN=SomStream Release, OU=Mobile Engineering, O=SomStream Media Ltd, L=Mogadishu, ST=Banadir, C=SO`
- **SHA-256 Digest:** `ae5f667e150a7e20f7279d7835ddc49ca7c9e90d5412908bee6a539e4b1d26fe`
- **Keystore Location:** Stored securely outside Git (`D:\SomStream-Keys\somstream-release.keystore`). Never committed to source control.

---

## What Changed in RC2
1. **Live Supabase PostgreSQL & Auth (ES256 JWKS):** Backend API reads and writes all profiles, subscriptions, channels, movies, series, episodes, favorites, watch history, downloads, payments, notifications, and audit logs directly in Supabase PostgreSQL (`https://lrwtahissaolbizahafj.supabase.co`).
2. **Phone-Based OTP Authentication & Hormuud SMS Module:**
   - Mobile registration collects E.164 phone number (`+252...` / international) and verifies via 6-digit SMS OTP before allowing sign-in.
   - Mobile login supports both Email + Password and Phone Number + Password.
   - Forgot Password & Reset Password use Phone OTP verification backed by Supabase Auth Admin API.
3. **Dynamic Catalog Sync (No APK Rebuild for Admin Updates):** Mobile Home, Movies, Free Movies, Live TV, Series, Movie Detail, Series Detail, and Video Player sync live catalog updates directly from the NestJS/Supabase API.
4. **Bundle Security Audit:**
   - Configured `EXPO_PUBLIC_API_URL=https://api.somstream.com` (HTTPS).
   - Zero `10.0.2.2` localhost URLs baked into production release defaults.
   - Zero `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, SMS keys, or EVC secrets inside the APK.

---

## Remaining External Production Blockers
1. **Production API Hosting:** Deploy `apps/api` to `https://api.somstream.com` with valid TLS certificate.
2. **Official Hormuud SMS Credentials:** Configure `HORMUUD_SMS_API_URL`, `HORMUUD_SMS_API_KEY`, `HORMUUD_SMS_SENDER_ID`, and `HORMUUD_SMS_ACCOUNT_ID` in backend secrets.
3. **Official Hormuud EVC Plus Merchant Credentials:** Configure `EVC_API_BASE_URL`, `EVC_API_KEY`, `EVC_MERCHANT_ID`, `EVC_MERCHANT_NUMBER`, and `EVC_WEBHOOK_SECRET`.
4. **Commercial Live TV Licensing:** Replace `TEST_CHANNEL` entries with commercially licensed streaming feeds before public commercial distribution.
5. **Physical Android Device QA:** Complete final sign-off on a physical Android phone once production API URL is live.
