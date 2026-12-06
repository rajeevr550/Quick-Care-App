# QuickCare Services — Android APK Build Guide

- **App Name:** QuickCare Services
- **Package ID:** `com.quickcare.sultanganj`
- **Mode:** Offline Bundled Capacitor Android App
- **Included Native Features:**
  - Custom QuickCare adaptive launcher icon & teal splash screen (`#0f766e`)
  - Solid teal non-overlapping Android status bar (including Android 15 support)
  - Camera & Gallery proof photo uploads for Field Staff
  - Direct Phone Call (`tel:`), WhatsApp (`wa.me`), and Google Maps native app routing
  - Android hardware Back button navigation with double-tap exit protection

---

## Method 1: 1-Click Cloud APK Build via GitHub Actions (Recommended — No PC Setup)

1. Push this project to a GitHub repository (public or private).
2. Open your repository on GitHub and click the **Actions** tab.
3. Select **Build QuickCare Android APK** (it starts automatically on push, or click **Run workflow**).
4. Once the build finishes (~2–3 minutes), scroll down to **Artifacts** and click **QuickCare-Services-APK** to download `QuickCare-Services.apk`.
5. Transfer `QuickCare-Services.apk` to your Android phone and tap it to install.

---

## Method 2: Build Locally in Android Studio

Make sure **Node.js 20+** and **Android Studio (with JDK 21)** are installed on your PC:

```bash
npm install
npm run android:sync
npx cap open android
```

In Android Studio, go to **Build → Build Bundle(s) / APK(s) → Build APK(s)** to generate the `.apk` file at:

`android/app/build/outputs/apk/debug/app-debug.apk`
