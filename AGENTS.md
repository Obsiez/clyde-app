# AGENTS.md — Developer & AI Agent Handoff Guide

This repository contains **both** the Google AI Studio / React PWA frontend (`src/`) and the Capacitor 9 Android project (`android/`, `com.clyde.ledger`). Keep both platforms working in sync when making changes.

---

## 1. Environment & Build Commands

- **Install dependencies**: `npm install --legacy-peer-deps` (required because `esbuild@0.25.0` vs `vite@8` has a peer dependency conflict under strict `npm install`).
- **Dev server (AI Studio compatible)**: `npm run dev` (`vite --port=3000 --host=0.0.0.0`, respects `DISABLE_HMR=true` in `vite.config.ts`).
- **Typecheck & web build**:
  ```bash
  npm run lint     # tsc --noEmit
  npm run build    # outputs to dist/ with base: './'
  ```
- **Sync to Android**:
  ```bash
  npx cap sync android
  ```
- **Android APK build (Windows PowerShell example)**:
  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
  $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
  Set-Location android
  .\gradlew.bat assembleDebug --no-daemon
  ```
- **Firebase Rules deploy**: `npx -y firebase-tools@latest deploy --only firestore:rules --project challan-track`

---

## 2. Project Structure & Key Files

### Web Application (`src/`)
- `src/App.tsx`: Root shell, authentication flow (`@capacitor-firebase/authentication` native Credential Manager on Android + popup/redirect on web), `FloatingBottomNav`, GPU theme toggle veil, tab keep-alive (`visitedTabs`), and bank SMS background listener.
- `src/main.tsx`: Initializes `initBottomSheetEngine()` and native Android IME input viewport repositioning (`clyde-ime-changed`).
- `src/firebase.ts` & `firebase-applet-config.json`: Supports `VITE_FIREBASE_*` environment variables (see `.env.example`) with safe placeholder defaults in `firebase-applet-config.json` (never commit real API keys). Local Guest Mode runs offline without Firebase.
- `android/app/google-services.json` (gitignored) & `android/app/src/main/res/values/strings.xml`: Gradle builds cleanly even when `google-services.json` is absent; add `google-services.json` locally and set `default_web_client_id` when wiring Firebase Auth on Android.
- `firestore.rules` & `firebase-blueprint.json`: Hardened per-user security rules and data schema. Any modifications to `firestore.rules` must preserve strict `request.auth.uid == userId` isolation, field/size validators, and `allow list: if false` on `payment_stashes` and `payment_qr_ids`.
- `src/components/`:
  - `CustomerManager.tsx`: Customer & credit card ledgers, swipe actions, SMS sender picker, PDF/PNG statements.
  - `QuickEntryModal.tsx`: Fast transaction entry sheet.
  - `CalculatorKeypad.tsx`: Custom mobile numpad (`data-numpad="true"`). Inputs needing the OS native numeric keyboard (e.g., MFS phone numbers, Bank account/routing numbers in `PaymentStashModal.tsx`) explicitly set `inputMode="numeric" data-numpad="false"`.
  - `PaymentStashModal.tsx` & `PaymentStashPublicView.tsx`: Saved MFS/Bank payment stash (Manage tab includes `GripVertical` drag-to-reorder with `data-no-sheet-drag="true"`; Public View excludes edit/drag handles).
  - `BottomSheet.tsx` & `src/lib/bottomSheetEngine.ts`: Global pull-down bottom sheet physics (tracks 1:1 with touch, respects inner `scrollTop <= 1`, requires removing `!important` from `.animate-slide-up` in `src/index.css`).
  - `SettingsManager.tsx`, `RemindersManager.tsx`, `GoalsManager.tsx`, `BiometricLockScreen.tsx`, `ContactNumberPickerModal.tsx`.
- `src/lib/`:
  - `nativePlatform.ts`: Unified Capacitor plugin wrappers + fallbacks for web.
  - `haptics.ts`: 5-level calibrated Android haptic feedback with 120ms global deduplication.
  - `sounds.ts`: Bridges to `ClydeSound` (`AudioTrack` Notification stream) on Android, Web Audio API on web.
  - `bankSmsParser.ts`: Extracts amount, merchant, timestamp, and matches `UserTagConfig` for credit card bank SMS messages.

### Android Project (`android/`)
- Package / App ID: `com.clyde.ledger` (`capacitor.config.ts`, `android/app/build.gradle`)
- `android/app/google-services.json` (gitignored) & `android/app/src/main/res/values/strings.xml`: Gradle builds cleanly without Firebase config; drop `google-services.json` here and set `default_web_client_id` later if enabling Firebase Auth.
- `android/app/src/main/java/com/clyde/ledger/MainActivity.java`:
  - Registers all custom Capacitor plugins before `super.onCreate(savedInstanceState)`.
  - Enables Edge-to-Edge insets, pushes `--clyde-safe-top`, `--clyde-safe-bottom`, and `--clyde-ime-bottom` CSS vars plus `clyde-ime-changed` events to the WebView.
- Custom native plugins (`android/app/src/main/java/com/clyde/ledger/`):
  - `ClydeContactsPlugin.java` — native contact & photo picker.
  - `ClydeBiometricPlugin.java` — `androidx.biometric.BiometricPrompt` lock verification.
  - `ClydeSystemUiPlugin.java` — status/navigation bar theme & insets.
  - `ClydeHapticsPlugin.java` — `VibrationEffect` (`USAGE_MEDIA` attributes to avoid OEM touch attenuation).
  - `ClydeSoundPlugin.java` — RMS-normalized PCM micro-tones via `USAGE_NOTIFICATION_EVENT`.
  - `ClydeNotificationsPlugin.java` — immediate & scheduled notifications (`ic_stat_clyde`).
  - `ClydeSharePlugin.java` — native `FileProvider` sharing for PDFs/PNG receipts.
  - `ClydeSmsPlugin.java` & `ClydeSmsReceiver.java` — inbox sender scanning (`getRecentSmsSenders`), background SMS queue (`drainPendingSms`), and live event dispatch (`bankSmsReceived`).

---

## 3. Rules When Continuing Work

1. **Always run `npm run build && npx cap sync android`** after modifying `src/` or `public/` before building Android APKs (`android/app/src/main/assets/public/` is gitignored and generated by Capacitor sync).
2. **Never add `!important` back to `.animate-slide-up` animation** in `src/index.css` — `bottomSheetEngine.ts` overrides entrance animations during pull-down drag.
3. **Never add `clip-path` transitions** back onto `.glass-chrome-bottom` in `src/App.tsx` or heavy `backdrop-filter` recomposition inside theme/navigation animations — Android WebView drops frames on animated `clip-path` over blur layers.
4. **Do not break AI Studio compatibility**: keep `vite.config.ts` (`port: 3000`, `DISABLE_HMR`), `metadata.json`, `package.json`, and `firebase-applet-config.json` intact.
