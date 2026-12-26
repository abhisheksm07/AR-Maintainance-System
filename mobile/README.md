# IndusXR Field

IndusXR Field is the standalone Expo (SDK 58) + React Native + TypeScript mobile app for field technicians working with IndusXR machines. It uses Expo Router, `expo-camera` for QR scanning, `expo-secure-store` for session credentials, AsyncStorage for read-only offline snapshots, Axios, and Socket.IO.

The app is Android-first v1. It follows the website's light visual language (`#f2f0e9` canvas, `#ff5a1f` accent) and talks to the existing Express/MongoDB backend under `/api`.

## What is in v1

- Login and technician registration (registration always creates a `TECHNICIAN`; there is no role picker).
- Home dashboard with fleet counts, attention list, recent maintenance, and live socket status.
- Fleet search/filter, native QR scan with manual machine lookup, and machine detail with live telemetry, faults, procedures, and guides.
- Fixes catalog with search and filters.
- Safety-gated maintenance procedures with local resume/abandon flow, explicit safety checklist on safety-critical steps, and server conflict handling.
- Maintenance history, with admin-only lock release for in-progress sessions.
- Profile and admin machine registration/deletion with the retained-records warning.
- Read-only cached snapshots with stale timestamps when the backend is unreachable.

### Deferred beyond v1

Native 3D/AR rendering, Unity launch, web AR handoff, threshold editing in mobile, offline write queue, demo fault injection, push notifications, QR label generation, store signing/submission, production OTA channels, and CI native binary builds.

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

The app needs camera permission only for QR scanning. If permission is denied, the Scan tab offers `Open Settings`, retry when the OS allows it, and manual lookup. Simulators without a camera cannot scan QR codes.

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

## Verification status and limits

Automated checks passing at implementation handoff:

- `cd mobile && npm test -- --runInBand` - 10 suites, 83 tests passed.
- `cd mobile && npm run typecheck` - passed.
- `cd mobile && npx expo-doctor` - 20/20 checks passed.
- `cd mobile && npm run export:check` - Android and iOS production bundles exported (bundle verification only, not native binaries).
- `cd backend && node scripts/verify-backend-safety.mjs` - backend safety contract harness passed.
- `cd frontend && npm run build` - Vite production build passed.

**Current readiness: bundle-verified only.** A Metro/Expo bundle is not a native APK/IPA build, and no physical-device acceptance run has been completed in this environment. The app is not shipped or field-ready until all nine checklist items pass on a named Android phone.

Known limits:

- No physical Android device, Android SDK, Xcode, or hosted HTTPS backend was available here.
- **iOS remains unverified** until an Apple device/tester is available, even though its configuration and JS bundle build.
- Real camera permission prompts and scanning speed, SecureStore restore, Socket.IO over plant Wi-Fi, font rendering, and touch ergonomics require device verification.
- Local HTTP works only in development; production builds require HTTPS.

## Physical Android acceptance checklist

Record the device details before starting:

- Device model: `________________`
- Android version: `________________`
- Tester: `________________`
- Backend target (LAN or HTTPS): `________________`
- Build/run method (Expo Go or internal build): `________________`

All nine checks must pass on this named device before the app is called shipped or field-ready:

- [ ] **1. Auth lifecycle:** register creates a technician; login persists; reopening restores from SecureStore; an expired/invalid token returns to login.
- [ ] **2. Camera permission:** allowing camera works; denying shows the explanation, `Open Settings`, and manual lookup that still resolves a machine.
- [ ] **3. QR resolution:** a valid IndusXR QR opens the correct machine; an unknown/invalid code shows a clear error.
- [ ] **4. Live telemetry:** readings update over Socket.IO; reconnect and foregrounding refetch the snapshot.
- [ ] **5. Offline read-only:** airplane mode shows cached data with the stale timestamp, and write actions (fault resolve, procedure actions, admin writes) are disabled.
- [ ] **6. Safety-gated procedure:** completing a safety-critical step without verification is blocked (and server 400/403 messages show); completing with verification works and machine/fault state updates.
- [ ] **7. Interrupted procedure:** kill the app mid-procedure and reopen; `Resume` appears, no duplicate session is created; `Abandon` releases the machine lock.
- [ ] **8. Admin destructive flow:** admin can register a machine; delete shows the exact retained-records warning; deleting and re-registering the same ID surfaces the retained old records.
- [ ] **9. Logout hygiene:** logout clears SecureStore and all app caches/pointers; the next launch requires login.

If any item is unverified, the handoff must state which items remain unverified and keep the status at bundle-verified only.

## Troubleshooting

- **`EXPO_PUBLIC_API_URL is missing`:** create `mobile/.env` from `.env.example` and restart Metro.
- **Phone cannot reach the backend:** use the workstation LAN IP, confirm both devices are on the same network, allow port `5000` through the firewall, and verify `http://<workstation-ip>:5000/api/health`.
- **Production bundle rejects URL:** use an `https://` API URL (and socket URL if set) for non-development builds.
- **QR scan unavailable:** grant camera permission, use a physical device, or type the machine ID in the manual lookup field.
- **Website installs from the retired `/assist` PWA:** the cleanup service worker clears old `indusxr-*` caches and unregisters itself after one online visit; `/fixes` remains available.
