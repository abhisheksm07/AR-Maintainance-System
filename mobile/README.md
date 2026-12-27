# IndusXR Field

IndusXR Field is the standalone Expo (SDK 58) + React Native + TypeScript mobile app for field technicians working with IndusXR machines. It uses Expo Router, `expo-camera` for QR scanning and AR camera preview, `react-native-webview` to host the shared Three.js PBR model viewer, `expo-secure-store` for session credentials, AsyncStorage for read-only offline snapshots, Axios, and Socket.IO.

The app is Android-first v1. It follows the website's light visual language (`#f2f0e9` canvas, `#ff5a1f` accent) and talks to the existing Express/MongoDB backend under `/api`.

## What is in v1

- Login and technician registration (registration always creates a `TECHNICIAN`; there is no role picker).
- Home dashboard with fleet counts, attention list, recent maintenance, and live socket status.
- Fleet search/filter, native QR scan with manual machine lookup, and machine detail with interactive 3D digital twin, live telemetry, faults, procedures, and guides.
- 3D model controls on machine detail (orbit/pinch, X-ray, exploded view, selectable parts) and a rear-camera AR overlay preview (scale, spin, reset) from the same machine record.
- Fixes catalog with search and filters.
- Safety-gated maintenance procedures with local resume/abandon flow, explicit safety checklist on safety-critical steps, and server conflict handling.
- Maintenance history, with admin-only lock release for in-progress sessions.
- Profile and admin machine registration/deletion with the retained-records warning.
- Read-only cached snapshots with stale timestamps when the backend is unreachable.

### Deferred beyond v1

Unity launch, true ARCore/ARKit world tracking and plane anchoring, threshold editing in mobile, offline write queue, demo fault injection, push notifications, QR label generation, store signing/submission, production OTA channels, and CI native binary builds.

### 3D/AR architecture and asset serving

- The backend exposes two public static mounts: `/mobile-viewer` (the built Vite bundle from `frontend/public/mobile-viewer`) and `/assets` (GLB models and HDRI environment maps from `frontend/public/assets`). No `.env`, config, or backend source files are served.
- After changing `frontend/mobile-viewer/` or the shared `InductionMotor3DViewer`/`data` modules, rebuild and commit the viewer bundle: `cd frontend && npm run build:mobile-viewer`.
- Machine detail embeds the viewer in a WebView and passes the machine's `assets.modelUrl`; AR opens `ar/[machineId]` with `expo-camera` behind a transparent WebGL canvas.
- The AR screen is a **camera-overlay alignment preview** (like the website's Mobile AR page), not depth-tracked ARCore/ARKit. It is read-only and does not create procedure sessions or modify records.
- Model files require the backend asset routes to be reachable; cached machine metadata alone does not cache GLB/HDRI files.

## Prerequisites

- Node.js and npm (the project was verified with Node 22 and npm 10).
- A running IndusXR backend and MongoDB.
- A physical Android phone with Expo Go for field testing, or an Android/iOS emulator.
- For a release/internal build: an HTTPS backend and an owner-supplied EAS or native build setup.

## 1. Start the backend

From the repository root:

```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

The backend serves `http://localhost:5000` by default. Seeded accounts are listed in the root `README.md`. For a phone on the same Wi-Fi, make sure the workstation firewall allows inbound TCP port `5000`.

In production, set strong unique values for `JWT_SECRET` and `UNITY_LAUNCH_SECRET`; the server fails fast when either is missing. Local development fallbacks are for development only.

## 2. Configure the mobile API URL

```bash
cd mobile
cp .env.example .env
```

Edit `mobile/.env` and set `EXPO_PUBLIC_API_URL` to a full API base URL including `/api`:

| Target | Example `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Physical phone on the same LAN | `http://192.168.1.20:5000/api` (replace with the workstation's LAN IP) |
| Android emulator | `http://10.0.2.2:5000/api` |
| iOS simulator | `http://localhost:5000/api` |
| Production / internal release | `https://your-host.example/api` |

Do not use `localhost` from a physical phone: it points at the phone itself. The socket origin is derived automatically by removing the trailing `/api`. Set `EXPO_PUBLIC_SOCKET_URL` only when the socket host differs (for example `http://192.168.1.20:5000`).

`EXPO_PUBLIC_API_URL` is required. When `__DEV__` is false (production bundles), both the API URL and optional socket URL must use HTTPS; plain HTTP is rejected at startup. `mobile/.env` is gitignored.

## 3. Install and run

```bash
cd mobile
npm install
npm start
```

- **Physical phone with Expo Go:** keep the phone and workstation on the same LAN, set the LAN API URL above, and scan the Metro QR code with Expo Go.
- **Android emulator:** start an emulator and run `npm run android` (requires Android Studio/SDK).
- **iOS simulator:** run `npm run ios` on macOS with Xcode.
- **No camera (simulator or denied permission):** use the Scan tab's manual machine-ID lookup.

The app needs camera permission for QR scanning and the AR camera overlay. The Scan tab explains permission before asking and offers `Open Settings` plus manual lookup if denied. The AR screen requests permission once when opened, shows recovery actions when blocked, and offers a return to the 3D view. Simulators without a camera cannot scan QR codes or show the live AR camera preview; the 3D model remains usable.

### Internal/release builds

`npm run export:check` produces Metro production bundles for Android and iOS; **it does not create an APK, AAB, or IPA**. Store signing, EAS project configuration, submission, and production OTA are intentionally not included in this repository stage. An owner-supplied internal build or Expo Go run against an HTTPS backend is the intended v1 verification path.

## Commands

Run from `mobile/`:

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Expo dev server / Metro. |
| `npm run android` | Open on an Android emulator or connected device. |
| `npm run ios` | Open on an iOS simulator (macOS only). |
| `npm test -- --runInBand` | Run all jest-expo / React Native Testing Library suites. |
| `npm run typecheck` | Strict TypeScript check, including tests. |
| `npx expo-doctor` | Validate Expo project configuration and dependency alignment. |
| `npm run export:check` | Export production Metro bundles for Android and iOS into `dist/`. |

Backend safety contract checks, run from `backend/`:

```bash
node scripts/verify-backend-safety.mjs
```

Website build, run from `frontend/`:

```bash
npm run build
```

If `npm ci` reports a pre-existing Vite/plugin peer conflict, use `npm ci --legacy-peer-deps`.

## Offline behavior

- Successful reads are cached in AsyncStorage under `indusxr.cache.*` as `{ data, savedAt }`: fleet list, fixes catalog, machine bundle (identity, faults, procedures, guides), latest telemetry snapshot, procedure definition, maintenance history, and the non-secret active-session pointer per technician.
- When the network is unavailable, screens show the last cached data with an `Offline - saved at ...` banner and a read-only notice.
- **Writes are disabled offline:** login/register, fault resolution, procedure start/resume/complete/abandon, machine registration/deletion, and admin lock release require the backend. There is no offline write queue.
- Telemetry reconnects/refetches on socket reconnect and app foreground; missed events are reconciled from the REST snapshot.
- Logout clears SecureStore and all `indusxr.cache.*` entries, including the active-session pointer. The next launch requires login.

## Storage and security boundaries

- JWT and user record are stored in `expo-secure-store`, never AsyncStorage. No tokens or passwords are logged.
- AsyncStorage contains only cached read APIs and a non-secret active-session pointer; logout clears them.
- Registration always creates a `TECHNICIAN`; admin accounts are seeded/administratively provisioned.
- The backend enforces one `IN_PROGRESS` maintenance session per machine via an atomic lock, ownership/admin checks on step and abort calls, and server-side safety-gate checks. The phone handles `409` conflicts by refreshing the active session and showing Resume or the blocking holder.
- Fault resolution and simulation endpoints require auth; Unity component resolution accepts a user JWT or a matching launch token. Unity development helper routes return 404 in production.
- 3D/AR viewer URLs are built from the configured backend origin; the WebView page accepts only same-origin model paths. No JWT or SecureStore data is passed into the WebView, and AR overlay controls are client-side only.

## Verification status and limits

Automated checks passing at implementation handoff:

- `cd mobile && npm test -- --runInBand` - 11 suites, 91 tests passed.
- `cd mobile && npm run typecheck` - passed.
- `cd mobile && npx expo-doctor` - 20/20 checks passed.
- `cd mobile && npm run export:check` - Android and iOS production bundles exported (bundle verification only, not native binaries).
- `cd backend && node scripts/verify-backend-safety.mjs` - backend safety contract harness passed.
- `cd frontend && npm run build` - Vite production build passed.
- Backend static mounts verified locally: `/mobile-viewer/` served the viewer HTML/JS and `/assets/models/electric_induction_motor.glb` returned `200 model/gltf-binary`; path traversal returned `404`.

**Current readiness: APK-build verified only.** A local debug-signed release test APK (`IndusXR-Field-test.apk`, package `io.indusxr.field`) was built from this branch, and the embedded JS bundle contains the 3D viewer, AR screen, and `react-native-webview` package. It is not a store submission build, and no physical-device acceptance run has been completed in this environment. The app is not shipped or field-ready until all checklist items pass on a named Android phone.

Known limits:

- No physical Android device or Xcode/iOS toolchain was available here. The Android SDK/JDK was provisioned only in a temporary local toolchain to build the test APK; there is no hosted HTTPS backend.
- **iOS remains unverified** until an Apple device/tester is available, even though its configuration and JS bundle build.
- Real camera permission prompts, WebGL performance in Android WebView, touch orbit/pinch feel, camera-overlay alignment, scanning speed, SecureStore restore, Socket.IO over plant Wi-Fi, font rendering, and touch ergonomics require device verification.
- AR is a camera-overlay preview without depth tracking, plane detection, or anchor persistence; it is not ARCore/ARKit world AR.
- Expo release builds inline `__DEV__=false` and reject plain HTTP by default. The local LAN test APK requires the explicit `EXPO_PUBLIC_ALLOW_INSECURE_HTTP=true` opt-in in `mobile/.env`; remove it for production/store builds and use HTTPS. Android also needs cleartext traffic permitted for the local HTTP backend (the local ignored `android/app/src/main/AndroidManifest.xml` has `android:usesCleartextTraffic="true"`).

## Physical Android acceptance checklist

Record the device details before starting:

- Device model: `________________`
- Android version: `________________`
- Tester: `________________`
- Backend target (LAN or HTTPS): `________________`
- Build/run method (Expo Go or internal build): `________________`

All checklist items must pass on this named device before the app is called shipped or field-ready:

- [ ] **1. Auth lifecycle:** register creates a technician; login persists; reopening restores from SecureStore; an expired/invalid token returns to login.
- [ ] **2. Camera permission:** allowing camera works; denying shows the explanation, `Open Settings`, and manual lookup that still resolves a machine.
- [ ] **3. QR resolution:** a valid IndusXR QR opens the correct machine; an unknown/invalid code shows a clear error.
- [ ] **4. 3D model and AR overlay:** machine detail shows the interactive 3D model (orbit/pinch, X-ray, exploded, part selection); `Open AR camera overlay` shows the rear camera with the transparent model overlay and scale/spin/reset controls; blocking camera permission shows recovery actions and never a black screen; the model loads all seeded machine GLBs.
- [ ] **5. Live telemetry:** readings update over Socket.IO; reconnect and foregrounding refetch the snapshot.
- [ ] **6. Offline read-only:** airplane mode shows cached data with the stale timestamp, and write actions (fault resolve, procedure actions, admin writes) are disabled.
- [ ] **7. Safety-gated procedure:** completing a safety-critical step without verification is blocked (and server 400/403 messages show); completing with verification works and machine/fault state updates.
- [ ] **8. Interrupted procedure:** kill the app mid-procedure and reopen; `Resume` appears, no duplicate session is created; `Abandon` releases the machine lock.
- [ ] **9. Admin destructive flow:** admin can register a machine; delete shows the exact retained-records warning; deleting and re-registering the same ID surfaces the retained old records.
- [ ] **10. Logout hygiene:** logout clears SecureStore and all app caches/pointers; the next launch requires login.

If any item is unverified, the handoff must state which items remain unverified and keep the status at APK-build verified or lower (not shipped or field-ready).

## Troubleshooting

- **`EXPO_PUBLIC_API_URL is missing`:** create `mobile/.env` from `.env.example` and restart Metro.
- **Phone cannot reach the backend:** use the workstation LAN IP, confirm both devices are on the same network, allow port `5000` through the firewall, and verify `http://<workstation-ip>:5000/api/health`.
- **Production bundle rejects URL:** use an `https://` API URL (and socket URL if set) for non-development builds.
- **QR scan unavailable:** grant camera permission, use a physical device, or type the machine ID in the manual lookup field.
- **3D model or AR viewer does not load:** confirm the backend is running with the new static mounts (`http://<workstation-ip>:5000/mobile-viewer/` and `http://<workstation-ip>:5000/assets/models/electric_induction_motor.glb`), the phone can reach port `5000`, and the viewer bundle was rebuilt with `cd frontend && npm run build:mobile-viewer`.
- **AR camera stays black or denied:** grant camera permission for IndusXR Field in Android settings; close other apps using the camera; use a physical device (emulators may not expose a rear camera).
- **Website installs from the retired `/assist` PWA:** the cleanup service worker clears old `indusxr-*` caches and unregisters itself after one online visit; `/fixes` remains available.
