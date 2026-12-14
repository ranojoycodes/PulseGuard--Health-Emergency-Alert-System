# PulseGuard — Student Health Emergency Alert System (Prototype)

> **Medical Disclaimer:** PulseGuard is an educational student prototype and is **not** a certified medical device. It must never replace professional medical advice or calling local emergency services directly.

## Folder Structure
- `android-wear-project/` — Open directly in **Android Studio**:
  - `app/` — Android Phone App (Kotlin + Jetpack Compose, Health Connect, Wearable Data Layer listener, Firebase Auth/Firestore/FCM, Simulator Mode, `DangerDetector`, `EmergencyCoordinator`, JUnit tests).
  - `wear/` — Wear OS Smartwatch App (Compose for Wear OS, Health Services Heart Rate, accelerometer fall detection, Wearable DataClient/MessageClient sync, Watch Simulator Mode, Watch SOS & 30-second "I'm OK" alert).
- `src/` — Live **Web Clinic Dispatch Dashboard & Interactive Phone/Watch Simulator** (React + TypeScript + Tailwind CSS + Firebase Web SDK).
- `firebase-blueprint.json` & `firestore.rules` — Firestore schema blueprint and hardened security rules (owner-isolated PII + clinic-scoped alert assignment).

## Step-by-Step Setup Instructions

### 1. Run the Live Web Clinic Dashboard & Simulator
1. Open the live web preview (port `3000`).
2. Sign in with **Google Sign-In** (or enable **Email/Password** in Firebase Console → Authentication → Sign-in method to use email accounts).
3. Open **Clinic Dispatch** and click **Register 3 Demo Clinics**.
4. Switch to **Phone & Watch Simulator**, accept the three safety & privacy consent checkboxes, and test normal, exercise, and dangerous scenarios.

### 2. Connect Your Firebase Project to Android Studio
1. Open the Firebase Console for your project (`dazzling-block-pc43l` or your own project).
2. Add an Android app with package name `com.pulseguard.phone`.
3. Download `google-services.json` and place it in `android-wear-project/app/google-services.json`.
4. Open `android-wear-project/` in **Android Studio** and sync Gradle.

### 3. Run Unit Tests & Emulators
1. In Android Studio, right-click `android-wear-project/app/src/test/java/com/pulseguard/phone/DangerDetectorTest.kt` and click **Run** to verify threshold, exercise filtering, persistence recheck, SMS payload, and escalation rules.
2. Start an Android Phone Emulator (API 34+) and run the `app` configuration.
3. Start a Wear OS Large Round Emulator, use **Pair Wearable** in Device Manager, and run the `wear` configuration.
