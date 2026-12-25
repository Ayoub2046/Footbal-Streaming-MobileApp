# SomStream — Android Client Installation & Evaluation Guide

**Application:** SomStream (`com.somstream.mobile`)  
**Version:** 1.0.0 (Release Candidate)  
**Deliverable File:** `releases/android/SomStream-client-release.apk`  
**Minimum Android Version:** Android 7.0+ (API 24+) — Tested on Android API 37 Emulator  
**Supported Architectures:** ARM64 (`arm64-v8a`), ARMv7 (`armeabi-v7a`), and x86_64

---

## 1. Installing SomStream Directly on an Android Phone (No Android Studio Required)

You can install `SomStream-client-release.apk` directly onto any compatible Android phone in under 2 minutes:

1. **Transfer the APK** to your Android phone via USB cable, Google Drive, WhatsApp/Telegram document transfer, or direct HTTPS download.
2. **Open Files / Downloads** on your phone and tap `SomStream-client-release.apk`.
3. **Allow Installation from This Source (First Time Only):**
   - Android will show a security prompt: *"For your security, your phone currently isn't allowed to install unknown apps from this source."*
   - Tap **Settings** -> toggle **Allow from this source** ON -> tap the Back arrow.
4. Tap **Install** and wait for installation to finish.
5. Tap **Open** to launch **SomStream** from your home screen or app drawer.

> **Google Play Protect Prompt:** Because this Release Candidate APK is sideloaded directly before Google Play Store publication, Play Protect may display *"Unrecognized app developer"*. Tap **More details -> Install anyway** (only if you received the APK directly from the SomStream release folder).

---

## 2. First Launch & Feature Walkthrough

1. **Splash & Onboarding:** Launch SomStream to see the animated brand splash screen and 3-step onboarding walkthrough (Live TV, Movies & Series, Offline Downloads).
2. **Account Registration / Sign In:**
   - Tap **Get Started** to create a new account or **Sign In** with an existing account.
   - *(Note: Account registration, login, backend channel sync, and Hormuud EVC Plus payments require your deployed SomStream HTTPS backend server to be live at the configured `EXPO_PUBLIC_API_URL`.)*
3. **Bottom Navigation Tabs:**
   - **Home:** Featured banner, Continue Watching, Live Now, Popular TV Channels, FREE MOVIES, Trending Movies, Popular Series, Sports Highlights, and Recommended content.
   - **Live TV:** Search and filter channels by Category, Country, and Language; tap any channel to open the live video player with EPG schedule, quality picker, audio/subtitles, fullscreen, and Picture-in-Picture.
   - **Movies:** Browse All, Movies, Series, and genres, plus the dedicated **FREE MOVIES — Watch Without Subscription** catalog.
   - **Sports:** View sports categories (Football, Basketball, Tennis, Other), fixtures, match details, reminders, and video highlights.
   - **Profile:** Access My Subscription, Payment History, Downloads, Watch History, Favorites, Edit Profile, Settings (English & Somali language switcher, Dark/Light mode, Wi-Fi-only downloads, storage manager), Help & Support, About, and Logout.
4. **Downloading Free Movies for Offline Viewing:**
   - Open any eligible **FREE** movie -> tap **Download**.
   - Track real-time download progress, pause/resume, cancel, or delete under **Profile -> Downloads**.
   - Once completed, switch your phone to **Airplane Mode** and tap **Play Offline** to verify offline playback from app-private sandbox storage.
   - *(Live TV and Live Sports always require an active internet connection.)*
5. **Hormuud EVC Plus Subscription Checkout:**
   - Open **Profile -> My Subscription**, select Weekly, Monthly, or Yearly, review the authoritative price and SomStream merchant receiving number, and enter your Somali EVC Plus phone number (**SomStream will never ask for your EVC PIN**).
   - *(Until official Hormuud Telecom live merchant credentials are configured on the production backend, production checkout remains safely blocked to prevent fake activations.)*

---

## 3. Troubleshooting

| Issue | Resolution |
|---|---|
| *"App not installed as package conflicts with an existing package"* | Uninstall any older debug build of `com.somstream.mobile` before installing the signed Release APK. |
| *"Unable to reach SomStream servers"* on Sign In | Verify your phone has internet access and that the production NestJS API is deployed and reachable over HTTPS (`https://api.somstream.com/api/health`). |
| Offline download pauses on cellular data | Check **Profile -> Settings -> Download over Wi-Fi only** or connect to Wi-Fi and tap **Resume**. |
| Video buffering on slow mobile data | Inside the Video Player, tap the **Quality** pill and choose `480p` or `360p`, or enable **Data Saver** in Settings. |
