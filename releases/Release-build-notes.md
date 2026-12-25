# SomStream — Android Release Build Notes

**Release Version:** `1.0.0` (Version Code `1`)  
**Release Classification:** **Release Candidate (`v1.0.0-RC1`)**  
**Build Date:** December 25, 2026  
**Application ID:** `com.somstream.mobile`  
**App Name:** SomStream (`Watch. Enjoy. Be Together.`)  
**Min SDK / Target SDK / Compile SDK:** Android 7.0 (`API 24`) / Android 16 (`API 36`) / `API 37`  
**Native Architectures:** `arm64-v8a` (64-bit Android handsets & Play Store requirement), `x86_64` (Android Emulator)  
**Configured Production API Endpoint:** `https://api.somstream.com` (HTTPS-only; `android:usesCleartextTraffic="false"`)

---

## 1. Verified Release Artifacts

| Artifact | Exact File Path | Exact Size | SHA-256 Checksum | Signature Verification |
|---|---|---|---|---|
| **Signed Client APK** | `releases/android/SomStream-client-release.apk` | **71,145,038 bytes (67.85 MB)** | `D6F3A0E86D27DC45EC29D031820F00DFB6AEC86DD34AD6D4A4192C1CA8B93799` | **PASS** (`apksigner verify`: APK Signature Scheme v2, RSA-2048) |
| **Google Play AAB** | `releases/android/SomStream-release.aab` | **52,461,068 bytes (50.03 MB)** | `02CF3361AE969337B51B0A78CB67B8445D9FCDD0280F2C7B9E3AACE63130CFDA` | **PASS** (`jarsigner -verify`: `jar verified`) |

---

## 2. Signing Certificate Summary (No Secrets Disclosed)

- **Keystore Location (Outside Repository):** `D:\SomStream-Keys\somstream-release.keystore` *(stored strictly outside the Git repository; passwords injected via environment variables at build time and never committed to source control)*
- **Key Alias:** `somstream-release`
- **Algorithm / Size:** RSA 2048-bit (`SHA384withRSA`), PKCS12 format, 10,000-day validity
- **Certificate Distinguished Name (DN):** `CN=SomStream Release, OU=Mobile Engineering, O=SomStream Media Ltd, L=Mogadishu, ST=Banadir, C=SO`
- **Certificate SHA-256 Digest:** `ae5f667e150a7e20f7279d7835ddc49ca7c9e90d5412908bee6a539e4b1d26fe`
- **Certificate SHA-1 Digest:** `13ed784652a0ad52507a1eddf7199ad74f9c9ad5`

---

## 3. Release Hardening Included in `1.0.0-RC1`

- R8 full code shrinking, optimization, and obfuscation (`minifyEnabled=true`, `shrinkResources=true`).
- Standalone embedded Hermes production JS bundle (`1,783 modules`, `58 assets`) — runs completely independently without Metro or Android Studio.
- Removed development-only shortcuts (`Explore Dev Preview` button and prefilled demo credentials gated behind `__DEV__`).
- Removed `SYSTEM_ALERT_WINDOW` dev overlay permission; disabled cleartext HTTP (`android:usesCleartextTraffic="false"`) and Android auto-backup (`android:allowBackup="false"`).
- Zero embedded backend secrets, zero `SUPABASE_SERVICE_ROLE_KEY`, zero Hormuud API secrets, and zero mock payment success paths in production.
- App-private offline download storage (`expo-file-system` sandbox directory `somstream_offline/`) for authorized FREE and entitled Premium movies.

---

## 4. Verification Summary

- **Cryptographic Verification:** `apksigner verify` (`exit 0`) and `jarsigner -verify` (`exit 0`) both passed.
- **Standalone Emulator Smoke Test (`emulator-5554`, API 37):** Installed cleanly (`INSTALL_EXIT=0`), cold-launched (`com.somstream.mobile/.MainActivity`), visually verified Onboarding -> Welcome -> Login (no dev buttons or prefilled credentials), verified background resume and cold restart with **0 `AndroidRuntime`/`ReactNativeJS` errors**.
- **Backend & Security Suite:** **31 / 31 tests passed** (security headers, brute-force lockout, refresh rotation, session revocation, RBAC, IDOR, upload path-traversal & magic-byte validation, all 12 Hormuud EVC Plus scenarios, IPTV-org M3U parser & SSRF guard).
- **Web Admin Dashboard:** Next.js 16.5 Turbopack production build passed (`20/20` routes including `/m3u-import`, `/evc-settings`, `/audit-logs`) with verified Tailwind CSS v4 output.

---

## 5. Release Candidate Blockers Before Public Production Launch

This build is honestly classified as a **Release Candidate (`1.0.0-RC1`)** rather than fully production-live because the following external items remain outside the local repository:

1. **Official Hormuud EVC Plus Live Credentials & API Documentation:** Needed to map official Hormuud HTTP endpoints and enable live EVC Plus transactions (`NODE_ENV=production` safely blocks simulated test mode).
2. **Production Backend & Supabase Deployment:** Deploy `apps/api` to `https://api.somstream.com`, deploy `apps/admin` to `https://admin.somstream.com`, apply `supabase/migrations/0001`–`0003` to a live Supabase project, and run live PostgreSQL RLS verification.
3. **Commercial Content Distribution Rights:** Replace `iptv-org` testing streams and sample MP4 trailers with licensed channels/movies and configure an external Widevine DRM license server if required by studios.
4. **Physical Android Handset QA Sign-Off:** Install `releases/android/SomStream-client-release.apk` on a physical Android phone and complete the 21-point real-device checklist (not yet performed because no authorized physical handset was connected).
