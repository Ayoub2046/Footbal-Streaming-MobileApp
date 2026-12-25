# SomStream — Full-Stack Streaming Platform

**Watch. Enjoy. Be Together.**

SomStream is a modern, dark-first streaming platform for Live TV, international television channels, sports, movies, series, and authorized offline free movie downloads—built for Somali and global audiences.

---

## Repository Structure

| Directory | Component | Technology |
|---|---|---|
| `apps/mobile` | Android & iOS Mobile Application (`com.somstream.mobile`) | React Native 0.88, Expo SDK 58, Expo Router, Expo Video, Expo FileSystem, Expo SecureStore, TypeScript |
| `apps/admin` | Web Administration Dashboard | Next.js 16.5 (Turbopack), React 19, Tailwind CSS v4, TypeScript |
| `apps/api` | Backend REST API | NestJS 11, TypeScript, `class-validator`, Supabase PostgreSQL client |
| `supabase/migrations` | PostgreSQL Schema, Indexes, RBAC & RLS Policies | Supabase PostgreSQL SQL (`0001`–`0003`) |
| `docs` | Architecture, Security Audit, QA, Deployment & Client Install Guides | Markdown |
| `releases` | Android Release Build Notes *(binary `.apk`/`.aab` excluded from Git; distribute via GitHub Releases)* | Markdown |

---

## Key Capabilities

- **Mobile App (`apps/mobile`):** Splash, 3-step onboarding, welcome, auth (login, register, forgot/reset password, secure token storage), Home, Live TV (category/country/language filtering + EPG), Sports, Movies & Series, dedicated **FREE MOVIES — Watch Without Subscription**, real app-private offline downloads & playback (`expo-file-system`), Hormuud EVC Plus subscription checkout, Payment History, Search, Favorites, Notifications, Watch History, and English/Somali Settings.
- **Web Admin Dashboard (`apps/admin`):** 20 desktop-first routes including Overview, TV Channels, Channel Providers, M3U Playlist Importer & Stream Health Monitor, Movies, Series, Episodes, Movie Upload Pipeline, Sports, Users, Subscriptions, Payments, Super Admin EVC Merchant Settings, Analytics, Notifications, Audit Logs, and Settings.
- **NestJS API (`apps/api`):** Hardened auth (scrypt hashing, 2h JWT + session revocation, refresh token rotation, brute-force lockout), 5-role backend RBAC (`super_admin`, `admin`, `content_manager`, `support_agent`, `customer`), direct-to-storage upload validation (path traversal, MIME, magic-byte header checks), playback & download entitlement authorization, modular Hormuud EVC Plus merchant payment adapter (idempotency, HMAC webhook verification, immutable historical merchant snapshots, production fail-fast guard), and IPTV M3U parser with SSRF protection & stream health probing.

---

## Local Development Quick Start

### 1. Backend API (`apps/api`)
```bash
cd apps/api
cp .env.example .env
npm install
npm run build
npm start
# Runs at http://127.0.0.1:4000/api
```

### 2. Web Admin Dashboard (`apps/admin`)
```bash
cd apps/admin
npm install
npm run build
npm start
# Runs at http://localhost:3000
```

### 3. Mobile Application (`apps/mobile`)
```bash
cd apps/mobile
npm install
npx expo start --android
```

### 4. Automated Security & Functional Verification
```bash
cd apps/api
node test/production-verification.mjs
```

---

## Documentation

- [Project Implementation Report](docs/PROJECT-IMPLEMENTATION-REPORT.md)
- [Security Audit Report](docs/SECURITY-AUDIT-REPORT.md)
- [QA Testing Report](docs/QA-TESTING-REPORT.md)
- [Production Deployment Guide](docs/DEPLOYMENT-GUIDE.md)
- [Android Client Installation Guide](docs/CLIENT-INSTALLATION-GUIDE.md)
- [Android Release Build Notes](releases/Release-build-notes.md)

---

## Security & Licensing Notes

- Real secrets (`.env`, `SUPABASE_SERVICE_ROLE_KEY`, `EVC_API_KEY`, `EVC_WEBHOOK_SECRET`) and Android release signing keystores (`*.keystore`, `*.jks`) are strictly excluded via `.gitignore` and must never be committed to Git.
- Public `iptv-org` M3U playlists are strictly for development and testing; production live channels and VOD titles require documented commercial distribution rights.
