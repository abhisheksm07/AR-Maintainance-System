# Web-Based AR & VR Maintenance Assistance System for Industrial Machines (`IndusXR`)

Complete full-stack + Unity XR industrial maintenance system featuring:
1. **Backend (`backend/`)**: Node.js, Express, MongoDB/Mongoose, JWT Auth + Role-Based Access Control, QR Code PNG generator, Socket.IO real-time telemetry simulator, rule-based fault detection, safety-gated step progression, and short-lived Unity Launch Token bridge.
2. **Frontend (`frontend/`)**: React 18, Vite, Three.js interactive 3D Electric Induction Motor Digital Twin (all 7 components: `MotorCasing`, `Stator`, `Rotor`, `Shaft`, `Bearings`, `CoolingFan`, `TerminalBox`), `html5-qrcode` live camera QR scanner, real-time fault monitoring dashboard, and all 10 platform pages.
3. **Unity XR Client (`unity-client/`)**: Unity 2022.3 LTS URP package manifest & modular C# scripts for deep-link bootstrapping (`IndusXRBootstrapper`), 3D Digital Twin kinematics (`MotorDigitalTwinController`), AR Foundation image tracking (`ARMachineAnchorController`), and XR Interaction Toolkit VR grab/reassembly training (`VRTrainingGrabValidator`).
4. **IndusXR Field Mobile App (`mobile/`)**: Standalone Expo SDK 58 / React Native / TypeScript app for Android-first field technicians, with native QR scanning, interactive 3D machine digital twin (Three.js served by the backend), camera-overlay AR preview, live telemetry/faults, safety-gated procedures with resume/abandon, read-only offline caches, and admin machine registration/deletion. True ARCore/ARKit tracking, Unity launch, and offline writes are deferred beyond v1.

---

## Quick Start Sequence

### 1. Start MongoDB & Backend API
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```
*Seeded credentials:*
- **Technician:** `tech@indusxr.io` / `Tech@123`
- **Administrator:** `admin@indusxr.io` / `Admin@123`

### 2. Start React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Start IndusXR Field Mobile App

The backend must be running first. From the repository root:

```bash
cd mobile
cp .env.example .env
npm install
```

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` for your target:

- **Physical phone on the same LAN:** `http://<workstation-LAN-IP>:5000/api` (for example `http://192.168.1.20:5000/api`), not `localhost`.
- **Android emulator:** `http://10.0.2.2:5000/api`.
- **iOS simulator:** `http://localhost:5000/api`.
- **Production/internal build:** `https://your-host.example/api` (HTTPS is required when `__DEV__` is false).

Then start Expo:

```bash
npm start
```

Open the QR code with Expo Go on an Android phone (same Wi-Fi) or use `npm run android` / `npm run ios`. See [`mobile/README.md`](mobile/README.md) for commands, 3D/AR setup, offline behavior, automated evidence, verification limits, and the physical Android acceptance checklist. The backend serves the viewer from `/mobile-viewer` and model/HDRI files from `/assets`; regenerate the committed viewer bundle after frontend viewer changes with `cd frontend && npm run build:mobile-viewer`.

> **Status:** A local debug-signed release test APK was built from this branch (`IndusXR-Field-test.apk`, Android package `io.indusxr.field`) and the backend serves the viewer from `/mobile-viewer` with models under `/assets`, but no physical-device acceptance run has been completed in this environment. Store signing/submission, production OTA, true trigger-persistent AR tracking, and Unity launch are deferred, and iOS remains unverified. It must not be called shipped or field-ready until all physical-device checks pass on a named Android phone and production builds target an HTTPS backend without the local insecure-HTTP opt-in.

Mobile checks:

```bash
cd mobile
npm test -- --runInBand
npm run typecheck
npx expo-doctor
npm run export:check
```

`export:check` exports Metro production bundles for Android and iOS; it does not create APK/IPA binaries. The local test APK was built separately with Gradle (`assembleRelease`) using a temporary JDK/SDK toolchain and debug signing key; for a phone on the LAN it uses `EXPO_PUBLIC_ALLOW_INSECURE_HTTP=true` in the untracked `mobile/.env`, which production builds must not set.

### Backend Auth and Mobile Safety Notes

- `POST /api/auth/register` always creates a `TECHNICIAN` and ignores client-supplied roles. Admin accounts are provisioned by seeding/server administration only.
- Seeded demo credentials remain as listed above: `tech@indusxr.io` / `Tech@123` (technician) and `admin@indusxr.io` / `Admin@123` (administrator). Seed upserts use `$setOnInsert`, so restarting the server does not reset changed passwords, roles, or badges.
- Production (`NODE_ENV=production`) requires strong `JWT_SECRET` and `UNITY_LAUNCH_SECRET` values; startup fails fast if either is missing. Local development keeps documented fallbacks with a warning.
- Maintenance sessions are limited to one `IN_PROGRESS` session per machine via an atomic lock shared by the web, mobile, and Unity session creators. Conflicting creates return `409` with the existing session; step and abort calls enforce owner-or-admin access, and aborting/completing releases the machine only when no other active session remains.
- Protected telemetry writes (simulate, fault resolve), admin threshold updates, and Unity component-fault resolution require auth; component resolution accepts a valid user JWT or matching Unity launch token and derives identity/mode from the token. Unity development helper routes return `404` in production.
- The old `/assist` PWA has been retired (page, manifest, icons, and registration links removed); `/fixes` remains. A one-release cleanup service worker clears old `indusxr-*` caches and unregisters itself after one online visit.

### 4. Open Unity XR Client
Open `unity-client/` in **Unity 2022.3 LTS** (Universal Render Pipeline). Unity Package Manager will automatically resolve `AR Foundation`, `ARCore`, `XR Interaction Toolkit`, `OpenXR`, and `Newtonsoft.Json` from `Packages/manifest.json`.
