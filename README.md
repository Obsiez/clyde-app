# CLYDE — Minimalist Business Ledger (Web PWA + Native Android App)

A modern, minimalist, offline-ready business ledger and credit-management workspace engineered for freelancers and SMEs. Runs as a React + Vite PWA and as a native **Capacitor 9 Android app** (`com.clyde.ledger`).

---

## ✨ Core Features

- **Ledger, Credit Cards & Dues Tracking**: Track customer balances, billing cycles, partial settlements, and due receipts.
- **Native Android Experience (Capacitor 9)**:
  - **Native Google Sign-In**: Credential Manager account picker via `@capacitor-firebase/authentication` (`skipNativeAuth: true`) wired to Firebase Auth.
  - **Bank SMS Auto-Entry**: Offline-capable credit card purchase detection (`ClydeSmsPlugin` + `ClydeSmsReceiver` + `bankSmsParser.ts`) with inbox sender selection and auto-tagging.
  - **Biometric App Lock**: Native Android BiometricPrompt fingerprint/biometric verification (`ClydeBiometricPlugin`).
  - **Contact Picker**: Pull customer phone numbers directly from Android Contacts (`ClydeContactsPlugin`).
  - **Calibrated Haptics & Notification Audio**: 5-level calibrated vibration engine (`ClydeHapticsPlugin`) and RMS-normalized micro-tones on Android's Notification audio stream (`ClydeSoundPlugin`).
  - **Edge-to-Edge UI & Interactive Bottom Sheets**: Translucent status-bar cutout/IME inset handling (`MainActivity.java`) and 1:1 finger-tracked pull-down bottom sheets (`bottomSheetEngine.ts`).
  - **Reminders, Receipts & Sharing**: Scheduled notifications with CLYDE icon (`ClydeNotificationsPlugin`), PDF/PNG receipt generation & native Android share (`ClydeSharePlugin`).
- **Offline Persistence**: Firestore `persistentLocalCache` + local queued mutations sync automatically when connectivity returns.

---

## 🛠️ Tech Stack

- **Web / UI**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion, `@solar-icons/react`, `lucide-react`, `sonner`
- **Backend**: Firebase 13 (Authentication + Cloud Firestore, project `challan-track`)
- **Android Shell**: Capacitor 9 (`@capacitor/android` 9.2), Java native plugins in `android/app/src/main/java/com/clyde/ledger/`

---

## 🚀 Web & AI Studio Quickstart

### Prerequisites
- Node.js 20+ (tested with Node 22)
- npm

### Commands
```bash
# Install dependencies (legacy-peer-deps avoids pre-existing Vite/esbuild peer mismatch)
npm install --legacy-peer-deps

# Start dev server (AI Studio / local web preview on port 3000)
npm run dev

# Typecheck and build production web bundle
npm run lint
npm run build
```

---

## 📱 Android App Workflow (Capacitor + Gradle)

### Prerequisites
- Android Studio (includes JBR / JDK) & Android SDK

### Sync Web Changes to Android
Whenever web code (`src/`) changes:
```bash
npm run build
npx cap sync android
# Or combined:
npm run cap:sync
```

### Build Debug APK (Windows PowerShell)
```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
Set-Location android
.\gradlew.bat assembleDebug --no-daemon
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

Or open in Android Studio:
```bash
npm run cap:open
```

### Regenerate Android Launcher Icons & Splash Assets
```bash
npm run cap:assets
```

---

## 🔥 Firebase Configuration (Placeholder by Default)

No live API keys are committed in this repository. Local **Guest Mode** works completely offline without Firebase credentials.

To enable cloud sync & Google Sign-In later:
- **Web**: Provide `VITE_FIREBASE_*` keys in `.env.local` (see `.env.example`) or replace placeholders in `firebase-applet-config.json` (avoid committing real keys).
- **Android**: Drop your `google-services.json` (gitignored) into `android/app/` and update `default_web_client_id` in `android/app/src/main/res/values/strings.xml`.
- **Firestore Security Rules**: `firestore.rules` can be deployed via `firebase deploy --only firestore:rules`.

> Note for AI agents & contributors: See [`AGENTS.md`](./AGENTS.md) for architecture notes, native plugin contracts, and UI invariants.
