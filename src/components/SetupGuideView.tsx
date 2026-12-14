import React from 'react';
import { FolderTree, Smartphone, Watch, Flame, CheckCircle } from 'lucide-react';

export const SetupGuideView: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
        <h2 className="text-xl font-semibold text-slate-900">
          Step-by-Step Student Setup & Demo Guide
        </h2>
        <p className="text-sm text-slate-600">
          Follow these simple steps to run the live web Clinic Dashboard, open the Kotlin Android &
          Wear OS apps in Android Studio, and demonstrate every phase without physical hardware.
        </p>
      </div>

      {/* Folder Structure */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <FolderTree className="w-4 h-4 text-blue-600" />
          <span>Project Folder Structure</span>
        </div>
        <pre className="text-xs font-mono bg-slate-900 text-slate-100 p-4 rounded-xl overflow-x-auto leading-relaxed">
{`pulseguard-workspace/
├── android-wear-project/           # Open this folder in Android Studio
│   ├── app/                        # Android Phone App (Kotlin + Jetpack Compose)
│   │   ├── src/main/.../logic/     # DangerDetector & EmergencyCoordinator
│   │   ├── src/main/.../simulator/ # VitalSimulatorEngine
│   │   ├── src/main/.../data/      # Health Connect, Wearable Listener, Firebase
│   │   ├── src/main/.../ui/        # Compose screens & ViewModel
│   │   └── src/test/.../           # JUnit unit tests (thresholds, recheck, SMS, escalation)
│   └── wear/                       # Wear OS Smartwatch App (Compose for Wear OS)
│       └── src/main/.../           # Health Services HR, Fall detector, DataClient, Watch SOS
├── src/                            # Live Web Clinic Dashboard & Phone/Watch Simulator
├── firestore.rules                 # Hardened Firestore security rules (deployed)
└── firebase-blueprint.json         # Firestore schema blueprint`}
        </pre>
      </div>

      {/* Step 1: Firebase */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <Flame className="w-4 h-4 text-amber-600" />
          <span>Step 1: Firebase Setup for Android & Web</span>
        </div>
        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700">
          <li>
            The web dashboard & simulator are already connected to your provisioned Firebase project
            and Firestore rules are deployed.
          </li>
          <li>
            If you want to sign in with Email/Password in addition to Google Sign-In, open{' '}
            <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              Firebase Console → Authentication → Sign-in method
            </span>{' '}
            and enable <strong>Email/Password</strong>.
          </li>
          <li>
            To connect the Android & Wear OS apps to the same Firebase project, register{' '}
            <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              com.pulseguard.phone
            </span>{' '}
            in Firebase Project Settings, download{' '}
            <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              google-services.json
            </span>
            , and place it inside{' '}
            <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              android-wear-project/app/
            </span>
            .
          </li>
        </ol>
      </div>

      {/* Step 2 & 3: Android Studio + Wear OS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Smartphone className="w-4 h-4 text-blue-600" />
            <span>Step 2: Run Android Phone App</span>
          </div>
          <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 leading-relaxed">
            <li>Open Android Studio and choose <strong>Open</strong> → select <span className="font-mono">android-wear-project/</span>.</li>
            <li>Let Gradle sync dependencies.</li>
            <li>Run unit tests first by right-clicking <span className="font-mono">DangerDetectorTest.kt</span> and choosing <strong>Run</strong>.</li>
            <li>Select the <strong>app</strong> configuration and launch it on an Android Emulator (API 34+ recommended for Health Connect).</li>
          </ol>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Watch className="w-4 h-4 text-emerald-600" />
            <span>Step 3: Pair & Run Wear OS Watch App</span>
          </div>
          <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 leading-relaxed">
            <li>In Android Studio Device Manager, create a <strong>Wear OS Large Round</strong> emulator.</li>
            <li>Click the three-dots menu next to your Phone emulator → <strong>Pair Wearable</strong> → select your Wear OS emulator.</li>
            <li>Select the <strong>wear</strong> run configuration and press <strong>Run</strong>.</li>
            <li>Toggle Watch Simulator Mode or press <strong>Watch SOS</strong> to see vitals and alerts sync live to the Phone app.</li>
          </ol>
        </div>
      </div>

      {/* Step 4: Live Demo Walkthrough */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <CheckCircle className="w-4 h-4 text-emerald-600" />
          <span>Step 4: Demo Checklist (Works Right Here in the Browser)</span>
        </div>
        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700">
          <li>Go to <strong>Clinic Dispatch</strong> and click <strong>Register 3 Demo Clinics</strong>.</li>
          <li>Switch to <strong>Phone & Watch Simulator</strong> and accept the 3 safety & privacy consent checkboxes.</li>
          <li>Click <strong>Exercise (HR 156 Ignored)</strong> — notice the Danger Detector confirms high heart rate during exercise does NOT trigger a false alarm.</li>
          <li>Click <strong>Low SpO2 (Hypoxia)</strong> once — notice it enters <strong>Recheck (1/2)</strong>. Click it a second time — the 30-second alarm sounds with an <strong>I'm OK</strong> button.</li>
          <li>Let the 30-second timer finish (or press <strong>MANUAL SOS</strong> and wait), then switch to <strong>Clinic Dispatch</strong> and click <strong>Accept</strong>. The Phone Simulator immediately displays which clinic is responding.</li>
        </ol>
      </div>
    </div>
  );
};
