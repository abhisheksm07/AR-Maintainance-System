# IndusXR Field — standalone mobile app

## ELI5

Today the only way to take IndusXR onto the plant floor is to open the website in a phone browser, and the earlier quick-assist idea tried to make that browser page installable like an app. You said no to that: you want a real, separate IndusXR app that lives on the technician's phone. This plan builds a brand-new app called **IndusXR Field** with Expo and React Native. A technician signs in, sees the fleet, scans a machine's QR label with the phone camera, watches live temperature, RPM, vibration, and torque, and opens the exact problem guide or repair procedure for that machine. Repair steps keep the same safety gates as the website. If the phone loses signal, the app can still show the last saved machine, guides, and procedure for reading, but it cannot record a step. If the app is killed halfway through a repair, it offers to resume the open session instead of starting a duplicate. The plan also fixes the platform gaps a safety app cannot ignore: anyone can currently register as an admin, repair sessions and fault resolutions do not require login, and a phone session has no truthful audit mode. The website stays as the desktop workspace, the rejected `/assist` PWA is removed, and nothing is built until you approve this plan.

## Before → after

- **Before:** Field work depends on the Vite website in a mobile browser, plus a rejected PWA quick-assist page at `/assist` with its manifest, service worker, and install prompt. There is no native app, no native camera scanner, no secure on-device token storage, and no resumable phone procedure. On the backend, registration accepts a client-chosen `ADMIN` role, seeded passwords are reset on every boot, session/step/fault writes are unauthenticated, and `executionMode` has no phone value.
- **After:** A new `mobile/` Expo + React Native + TypeScript app, **IndusXR Field**, runs on iOS and Android with a native bottom-tab shell and light editorial design. It covers sign-in/registration, fleet home with live status, searchable machine library, native QR scanning, machine detail with live telemetry and fault resolution, problem guides, safety-gated procedures with resume/abandon, maintenance history, profile, and admin-only machine registration/deletion. Read-only cached data with a stale timestamp stays viewable when the network drops; writes stay blocked.
- **Platform fixes:** Narrow backend safety changes make registration always create technicians, protect session/step/abort/fault/simulate/threshold writes with JWT auth, derive technician identity from the token, stop resetting seeded passwords on boot, require secrets in production, add `MOBILE` to the audit enum, and add an authenticated active-session lookup plus an abandon endpoint. The Unity component-fault route accepts either a normal user JWT or the existing Unity launch token and derives identity/mode from the verified token; the Unity component inspector sends its active launch token. Unity developer helper routes (`/latest-session`, `/latest-dev-session`) are disabled in production and kept only for local Unity Editor development. The web registration role picker is removed, the web procedure page handles signed-out users instead of posting a session, and fault-screen auth errors are shown instead of swallowed.
- **Website:** Keep the light desktop website, all existing working routes, the `/fixes` catalog, and every uncommitted fix/fleet change. Remove the Quick Assist links/route/page, manifest, PWA icons/meta tags, and add a one-release cleanup service worker that unregisters the old PWA, deletes `indusxr-quick-assist-v1`, and reloads controlled clients.

## Why it matters

A technician on a plant floor has one hand on a tool, gloves on, and unreliable signal between steel structures. A browser tab misses the camera, storage, navigation, and lifecycle behavior that make a phone tool trustworthy. A native app can open directly to a scan button, keep live telemetry in front of the technician, store the session securely between shifts, resume an interrupted safety-gated procedure, and show clearly when data is stale. Fixing the backend identity gaps at the same time makes the app's admin screen and LOTO audit real controls rather than cosmetic ones, and gives the business a credible phone product instead of a shortcut inside the desktop site.

## What caused this work

The light redesign was followed by a quick-assist PWA under `/assist`, registered from the website and installable on a phone. The owner rejected that direction: **"no i want a full seperate app /gstack-autoplan"**. The new app must be separate from the website, not a browser shortcut or web wrapper. The `/gstack-autoplan` outside review then checked the plan against the repository and found real safety/auth, resume, stale-screen, PWA-cleanup, and device-verification gaps; this plan incorporates those fixes.

## Big decisions

- **Expo SDK 58 + React Native + TypeScript + Expo Router.** One codebase for iOS and Android, file-based navigation with SDK 58 `Stack.Protected` auth guards, and first-party modules for camera, secure storage, fonts, and status bar. Expo Router and the supporting Expo modules are permissively licensed and actively maintained; they are the lowest-risk native path for a React/TypeScript team.
- **Build a new native technician app, not a web wrapper.** Capacitor would package the existing Vite site, but it would keep the website's DOM, bundle, and browser assumptions on the phone and is close to the PWA direction the owner rejected. The app gets its own screens and light design tokens rather than a WebView.
- **Do the narrow backend safety work in this plan.** Freezing the backend would leave self-service admin registration, unauthenticated maintenance/fault writes, forged technician identities, and an audit enum that cannot label phone work. This plan changes only auth/identity rules and adds three small API capabilities (`GET /maintenance/sessions/active`, `PATCH /maintenance/sessions/:sessionId/abort`, and `executionMode: 'MOBILE'`); existing read endpoints and successful response shapes stay compatible. Website adjustments are limited to registration role removal, signed-out procedure handling, and cleanup-worker update.
- **Make audit truth explicit.** `MaintenanceHistory.executionMode` gains `MOBILE`; mobile-created sessions send `MOBILE`. Existing `WEB`, `UNITY_DIGITAL_TWIN`, `UNITY_AR`, and `UNITY_VR` values are unchanged. No migration is needed because this is an additive enum value.
- **Resume before create, with a way out.** An interrupted procedure is recovered through the authenticated active-session lookup and a locally remembered session ID; the app offers Resume, never silently starts a duplicate, and offers Abandon for the owner. The server allows at most one `IN_PROGRESS` session per machine across phone and Unity creators and returns the existing session on conflict, so double taps or two devices cannot open overlapping procedures. Abandoning sets `ABORTED`, clears the machine lock only for that session, and restores the machine to the state implied by its open faults (critical, warning, or operational) only when no other active session remains.
- **Native field workflows first; native AR/3D deferred as an owner choice.** The app includes every field workflow and admin registration/deletion. Native GLB viewing, live AR overlays, and Unity/VR launch stay on the website/desktop. The web AR handoff is removed from this version because it is not read-only and has no safe phone URL/auth path. This is listed under What it won't do yet as the one scope choice for the owner.
- **Safety is enforced server first, then reflected in the UI.** The backend requires auth and ownership/admin rights for session, step, abort, fault-resolve, simulate, and threshold writes; component-fault resolution accepts a user JWT or a Unity launch token and trusts only verified-token identity/mode. The mobile UI disables a safety-critical complete button until the confirmation is checked and keeps the server's 400/401/403 message visible if a step is rejected. No offline queue writes maintenance progress.
- **Socket.IO plus REST resync, not polling.** Telemetry and new faults arrive on the existing `telemetry:update` and `fault:detected` broadcasts, filtered to the open machine. The screen refetches the REST snapshot on mount, app foreground, and socket reconnect so missed events cannot leave a stale reading.
- **Device security and honest offline mode.** JWT and user profile live in `expo-secure-store`, never AsyncStorage; non-secret read-only machine/guide/procedure snapshots live in AsyncStorage with timestamps and are cleared on logout. A 401 clears the session and returns to login; production builds require an HTTPS API URL; camera permission is requested only when the technician opens the scanner; no demo passwords are embedded in the mobile app.
- **Bigger outcome (recommended off):** Put the exploded 3D machine and step-linked AR highlights directly inside the native app, with offline-pinned media bundles and asset delivery per machine. That is the 10x field experience, but it needs GLB rendering on device, real camera tracking/anchors, asset auth, app-size management, and physical-device AR testing. It should be planned as its own project after this app proves real field use.

### Owner's words

- The owner, 2026-12-26: "no i want a full seperate app /gstack-autoplan" → does it

### Day one

| Action | Frequency | Source | Feature | Route | First build | Check |
| --- | --- | --- | --- | --- | --- | --- |
| Sign in and scan a machine QR label to open that machine | Every shift | owner words 1 | Native QR scan + machine detail | `mobile/app/(app)/(tabs)/scan.tsx` → `mobile/app/(app)/machines/[machineId].tsx` | Build 1 — Expo Go or internal build on the named Android phone | A valid label opens the right machine; an unknown code shows a clear error |
| Watch live temperature, RPM, vibration, and torque and resolve an active fault | Every shift | owner words 1 | Live telemetry + fault resolve | `mobile/app/(app)/machines/[machineId].tsx` | Build 1 | Socket update arrives; foreground/reconnect refetches; resolved fault clears |
| Find the problem guide for a fault and open its recommended procedure | Several times a week | owner words 1 | Fixes catalog + guide detail | `mobile/app/(app)/(tabs)/fixes.tsx` | Build 1 | Search/filter finds the guide; the recommended procedure opens the right procedure |
| Start, resume, or abandon a safety-gated repair procedure | Whenever repair work is due | owner words 1 | Procedures + safety gate + resume/abort | `mobile/app/(app)/procedures/[procedureCode].tsx` | Build 1 | Safety-critical step stays locked until confirmed; app kill offers Resume; Abandon releases the machine |
| Register or remove a machine as plant admin | When the fleet changes | owner words 1 | Admin console | `mobile/app/(app)/admin/index.tsx`, `mobile/app/(app)/admin/register.tsx` | Build 1 | New machine appears in the fleet; delete shows the retained-records warning and removes the machine record |

## Implementation plan

### 1. Backend safety, identity, and audit changes

Keep changes narrow and covered by contract checks.

- **`backend/src/middleware/authMiddleware.js`:** add exported `getJwtSecret()` and `getUnityLaunchSecret()` helpers. In production (`NODE_ENV=production`), missing env values throw fail-fast at server startup (`server.js`) and at use; in local development only, retain the current documented fallbacks and log a warning. Update `backend/.env.example` with non-secret placeholders and comments. Use the helpers in `authMiddleware.js`, `authRoutes.js`, and `unityRoutes.js`, and add a small `requireSessionOwnerOrAdmin(session)` helper or route-level check used by maintenance endpoints; session ownership matches the JWT `badgeId` to the session's `technicianBadgeId` (badge IDs are unique in `User.js`), or allows ADMIN. Add `requireAuthOrUnityLaunchToken` (accepts a valid user JWT or a valid Unity launch token; 401 otherwise) for the Unity component-fault route. Keep `requireAuth`/`requireAdmin` response behavior (401/403) unchanged.
- **`backend/src/routes/authRoutes.js`:** `POST /auth/register` ignores any client-supplied `role` and always creates `TECHNICIAN`; admins are provisioned by seed/server administration only. Keep response shape unchanged.
- **`backend/src/server.js`:** seed the two demo users with `$setOnInsert` (only when absent) so a server restart never resets an existing user's password, role, or badge. Machine/procedure/guide seeding stays idempotent as today.
- **`backend/src/models/MaintenanceHistory.js`:** add `MOBILE` to the `executionMode` enum and add a compound index on `{ machineId: 1, status: 1 }` for the active lookup and legacy pre-check. No migration or data rewrite.
- **`backend/src/routes/maintenanceRoutes.js`:**
  - `GET /maintenance/sessions/active?machineId=` (new, `requireAuth`): return the machine's single `IN_PROGRESS` session as `{ session }` (or `{ session: null }`). Used by the app before every create.
  - Shared session-creation guard for every `IN_PROGRESS` creator (`POST /maintenance/sessions`, Unity `/api/unity/launch-token`, Unity `/api/unity/latest-dev-session` creation branch): add one helper that preallocates the session ObjectId, atomically claims a per-machine lock (`Machine.activeSessionId`) only when it is null or points to a missing/non-`IN_PROGRESS` session (treated stale), creates the session with that id, and releases the lock only if it still points to that id when creation fails. A pre-check for legacy `IN_PROGRESS` rows blocks new creates; a duplicate create returns 409 `{ message, session: existing }` and never modifies or deletes existing rows. Concurrent stale-lock reclaims must not both succeed. `latest-dev-session` keeps reusing an existing active session; `launch-token` returns 409 instead of creating a duplicate.
  - `POST /maintenance/sessions` (`requireAuth`): validate that the procedure exists and belongs to the requested machine; derive `technicianName` and `technicianBadgeId` from the JWT, ignoring body identity fields; accept only `WEB` or `MOBILE` as the execution mode from this endpoint (default `WEB`); reject with 409 when the machine lock is held or a legacy `IN_PROGRESS` session exists; return 201 with `{ session }` as today.
  - `PATCH /maintenance/sessions/:sessionId/step` (`requireAuth`): require the caller to be the session owner (`technicianBadgeId` matches the JWT `badgeId`, which is unique in `User.js`) or an ADMIN; reject sessions whose status is not `IN_PROGRESS` with 409 (an `ABORTED` or `COMPLETED` session must never accept steps or flip back to completed); keep the existing sequential safety-gate 400/403 rules and messages intact; when the final step completes, clear the machine lock only if it points to this session, and release the machine to `OPERATIONAL`/resolve open faults/reset simulation to `NORMAL` only when no other `IN_PROGRESS` session exists for that machine (legacy duplicate rows stay blocking without false release).
  - `PATCH /maintenance/sessions/:sessionId/abort` (new, `requireAuth`): owner or ADMIN only; if already `ABORTED`, return 200 `{ session }` unchanged (idempotent retry); if `COMPLETED`, return 409; if `IN_PROGRESS`, set `status: 'ABORTED'`, save, clear the machine lock only if it points to this session, and release the machine from `MAINTENANCE` only when no other `IN_PROGRESS` session exists for that machine: to `CRITICAL` if any open fault is critical, `WARNING` if any other open fault remains, otherwise `OPERATIONAL`. Never blindly reset faults or simulation scenario.
- **`backend/src/models/Machine.js`:** add the additive `activeSessionId` lock field (ObjectId ref `MaintenanceHistory`, default `null`) used by the shared creation guard; no migration.
- **`backend/src/routes/unityRoutes.js`:** use the shared session-creation guard in `/launch-token` and the creation branch of `/latest-dev-session`; `/launch-token` returns 409 when the machine already has an active session, `/latest-dev-session` keeps returning the existing active session's launch token (normalizing a non-Unity active session's token mode to `DIGITAL_TWIN` so the token mode stays in `{DIGITAL_TWIN, AR, VR}`), and `/progress` clears the machine lock when it marks a session `COMPLETED` and sets the machine `OPERATIONAL` only when no other `IN_PROGRESS` session exists. Return 404 from `GET /latest-session` and `GET /latest-dev-session` when `NODE_ENV=production`; keep their current local-development behavior for the Unity Editor. Do not change bootstrap/progress token semantics or successful response payloads.
- **`backend/src/routes/telemetryRoutes.js`:** add `requireAuth` to `POST /:machineId/simulate` and `PATCH /faults/:faultId/resolve`. Protect `PATCH /:machineId/faults/resolve-component` with `requireAuthOrUnityLaunchToken`: accept a valid user JWT or a valid Unity launch token (mode claim limited to `DIGITAL_TWIN`, `AR`, or `VR`; invalid token claims return 401) whose `machineId` matches the route (403 on mismatch), derive `technicianName`/`technicianBadgeId` and `executionMode` only from the verified token (`UNITY_<mode>` for a launch token, `WEB` for a user JWT), ignore body identity and executionMode fields, and keep `componentKey`, `resolutionNotes`, and `completedSteps` handling and success payloads unchanged. Do not change success payloads of these routes.
- **Unity component-fault client:** update `unity-client/AR Maintainance System/Assets/Scripts/DigitalTwin/ComponentInspectorController.cs` to send `Authorization: Bearer <activeUnityLaunchToken>` on the `resolve-component` request, taking the active token from the existing bootstrapper/token holder; if no token is available or the request returns 401/403, keep the button usable and show a clear error. Do not embed the 12-hour user JWT in Unity.
- **`backend/src/routes/machineRoutes.js`:** add `requireAdmin` to `PATCH /:machineId/thresholds` (currently any logged-in user) so it matches its admin-only purpose. The mobile app still does not expose threshold editing.
- **Website compat fixes:** remove the registration Role picker and stop sending `role` from `LoginRegisterPage.jsx`/`AuthContext.register`; make `MaintenanceProcedurePage.jsx` show a "Sign in to start a guided procedure" state and skip `POST /sessions` when no user is loaded; show 401/403 messages from protected actions in `FaultMonitoringPage.jsx` (the scenario and fault-resolve handlers currently swallow errors) rather than leaving them silent. Do not alter the website's light design or `/fixes` work.
- Backend contract checks add: register with `role: ADMIN` returns `TECHNICIAN`; unauthenticated session/step/abort/fault-resolve/simulate/resolve-component/threshold calls return 401; a logged-in TECHNICIAN gets 403 on threshold update while an ADMIN succeeds; resolve-component accepts a valid user JWT (mode `WEB`) or matching Unity launch token (mode `UNITY_<mode>`), rejects an expired/invalid token 401 and a launch token for another machine 403, and stores token-derived technician identity/mode while ignoring spoofed body identity and body executionMode; a logged-in create ignores forged technician fields and stores `MOBILE`; a different technician's step/abort gets 403 while owner/admin succeeds; step safety 403/400 still fire; step PATCH on an `ABORTED` or `COMPLETED` session returns 409 and leaves it unchanged; final step completion releases the machine/clears faults only when no other `IN_PROGRESS` session exists; active-session lookup returns the machine's in-progress row; a second create for the same machine (same or different procedure) returns 409 with the existing session unchanged, including concurrent requests where exactly one returns 201; Unity `/launch-token` returns 409 while a machine session is active and `/latest-dev-session` reuses the active session with a valid token mode even when that session is `MOBILE`/`WEB`; abort sets `ABORTED`, clears the machine lock only when it matches, restores healthy/attention status only when no other active session exists, never clears faults, and a repeated abort on an `ABORTED` session returns 200 unchanged while aborting a `COMPLETED` session returns 409; with two pre-existing `IN_PROGRESS` rows new creates return 409 until an admin aborts all of them; a stale `activeSessionId` pointing to a missing or aborted session is reclaimed by the next create; deleting then re-registering the same machine ID surfaces retained records (see F6 wording below); restarting the server does not reset a changed seeded user; production startup fails fast when `JWT_SECRET` or `UNITY_LAUNCH_SECRET` is missing; with both secrets present in production mode the server starts and both Unity helper routes return 404, while `latest-dev-session` still returns a token in dev mode.

### 2. Retire the rejected PWA cleanly

- Delete the quick-assist page and styling: `frontend/src/pages/AssistPage.jsx`, `frontend/src/styles/assist.css`.
- Delete `frontend/public/manifest.webmanifest` and the PWA-only icon files under `frontend/public/icons/` (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon-32.png`). Remove PWA/mobile-web-app meta tags and manifest link from `frontend/index.html`.
- Remove the `/assist` import, route, and bare-route branch from `frontend/src/App.jsx`; remove the assist label/branch from `frontend/src/components/Topbar.jsx`; remove Quick Assist links from `Navbar.jsx` and `MainDashboard.jsx`. Keep `/fixes` and all its links.
- **One-release cleanup worker:** keep the URL `frontend/public/sw.js` but replace its contents with a delete-only worker: on install `skipWaiting()`; on activate delete the `indusxr-quick-assist-v1` cache (and any other `indusxr-` cache), call `self.registration.unregister()`, then reload controlled window clients once. It installs no fetch handler and caches nothing. In `frontend/src/main.jsx`, replace the old registration block with a small production cleanup trigger that calls `navigator.serviceWorker.getRegistration()` and `registration.update()` if a registration exists; it must not keep registering a worker forever. This upgrades phones that already installed the PWA instead of leaving them on the cached shell. Plan a follow-up to delete `sw.js` after one release window.
- Do not touch unrelated uncommitted work: expanded fleet data, 3D viewer/model changes, troubleshoot catalog, or the two existing design docs.

### 3. Scaffold the standalone app

Create `mobile/` with the current Expo TypeScript template and Expo Router; align native package versions with `npx expo install` instead of hand-pinning.

- Config: `mobile/package.json` (including `"jest": { "preset": "jest-expo" }`), `mobile/app.json`, `mobile/tsconfig.json` (path alias `@/*` to `src/*`), `mobile/.env.example`, `mobile/README.md`, and lockfile.
- Branding/config: name **IndusXR Field**, slug `indusxr-field`, scheme `indusxrfield`, Android package and iOS bundle `io.indusxr.field`, `userInterfaceStyle: "light"`, camera permission copy, and the `expo-camera` config plugin.
- Assets: light app icon, adaptive icon, and splash bitmap under `mobile/assets/` derived from the existing IndusXR mark; Archivo, Instrument Serif italic, and JetBrains Mono fonts through the matching `@expo-google-fonts/*` packages.
- Dependencies: `expo-router`, `expo-camera`, `expo-secure-store`, `@react-native-async-storage/async-storage`, `expo-font`, `expo-splash-screen`, `expo-status-bar`, `expo-haptics`, `react-native-safe-area-context`, `react-native-screens`, `react-native-svg`, `lucide-react-native`, `axios`, and `socket.io-client`. Do not add `expo-web-browser`; there is no AR handoff in v1.
- Dev dependencies: `typescript`, `jest`, `jest-expo`, `@testing-library/react-native`, and `@types/jest`.
- Scripts: `start`, `android`, `ios`, `test`, `typecheck`, and `export:check` (`expo export --platform android` and iOS). No web target; this is an iOS/Android app.

### 4. Core services, storage, and design system

- `mobile/src/config.ts`: resolve `EXPO_PUBLIC_API_URL` (required; documented example only), strip trailing slashes, derive the Socket.IO origin by removing trailing `/api`, allow optional `EXPO_PUBLIC_SOCKET_URL`, require HTTPS when `__DEV__` is false, and raise a readable error if missing.
- `mobile/src/api.ts`: Axios instance with 10 s timeout, in-memory auth token injection, consistent backend-message extraction, and a registered unauthorized callback that ignores 401s from `/auth/login` and `/auth/register` (those stay visible form errors, not session-expiry logouts); API types mirroring the existing `User`, `Machine`, `SensorReading`, `FaultRecord`, `TroubleshootGuide`, `MaintenanceProcedure`, `MaintenanceHistory`, `MaintenanceSession`, and the new active/abort response shape; export one `toTelemetryReading(raw)` normalizer used by both REST and socket parsing into the internal shape keyed by `timestamp` (REST `GET /telemetry/:machineId` rows carry `createdAt` in `SensorReading.js`, while the socket payload carries `timestamp` in `telemetryEngine.js`; accept either, never lose the other field's time), and keep domain components off raw wire shapes; endpoint functions for auth, machines, telemetry, and maintenance (including active-session lookup and abort). No other server-shape changes.
- `mobile/src/state.tsx`: `AuthProvider` keeps token and user in SecureStore (never AsyncStorage), restores immediately and validates with `GET /auth/me` in the background (keep cached session on a network failure, clear on 401), and exposes `login`, `register`, and `logout` against the existing endpoints. Same file provides the namespaced AsyncStorage cache helper (`indusxr.cache.*`) storing `{ data, savedAt }` for the last successful machine list, machine bundles (including active faults and telemetry snapshot), assist lists, procedure definitions, and a non-secret pointer to the technician's active session per user; logout clears all app caches and the active-session pointer. Never log tokens or passwords.
- `mobile/src/qr.ts`: parse the existing QR payload shape (`{ system: "INDUSXR", machineId, qrIdentifier }`) and plain IDs, normalize case/whitespace, and reject oversized, empty, or control-character input before calling `GET /machines/:id`.
- `mobile/src/realtime.ts`: socket client plus `useMachineTelemetry(machineId)` hook connecting to the derived Socket.IO origin at `/socket.io`; subscribe/filter `telemetry:update` and `fault:detected` by machine ID; parse snapshot and socket readings through the single `toTelemetryReading` normalizer exported from `api.ts`, dedupe readings on source id plus timestamp, append in timestamp order, keep only the latest 60 readings per machine in memory `[estimated: 3000 ms server tick -> 20 readings/min]`, keep the latest reading, flag threshold breaches from the machine thresholds, and refetch the REST snapshot on mount, app foreground, and reconnect so missed events cannot stale the view. If the snapshot refetch fails, show cached snapshot with a visible "Offline — saved at …" label instead of an empty screen.
- `mobile/src/theme.ts`: light system only — limestone/paper canvas `#f2f0e9`, warm surface cards, near-black ink, muted warm gray, hairlines, signal-orange `#ff5a1f`, semantic teal/blue/amber/red/green, and the Archivo / Instrument Serif italic / JetBrains Mono typography scale. No dark mode or dark panels; native status/navigation bars stay light.
- `mobile/src/ui/base.tsx` and `mobile/src/ui/domain.tsx`: `base.tsx` holds `Screen`, `PageHeader`, `Card`, `PrimaryButton`, `SecondaryButton`, `TextField`, `StatusBadge`, `MetricTile`, `ProgressBar`, `SegmentedControl`, `EmptyState`, `ErrorBanner`, `LoadingState`, and `StaleDataBanner`; `domain.tsx` holds `GuideCard`, `GuideDetailSheet`, `SafetyGate`, `ProcedureStepCard`, and `Sparkline` (SVG). Touch targets are at least 44 pt, text scales, and every async screen has loading, empty, error-with-retry, and pull-to-refresh states.

### 5. Navigation and screens

Use Expo Router with `Stack.Protected` in `mobile/app/_layout.tsx` (SDK 58): unauthenticated routes are the `(auth)` group; every `(app)` route requires a restored session. Guards cover deep links as well as taps. Root layout loads fonts/keeps the splash until fonts and cached auth restore settle, wraps the app in `AuthProvider`, `SafeAreaProvider`, and a light `StatusBar`.

- **Auth — `(auth)/login.tsx`, `(auth)/register.tsx`:** email/password login; name/email/password/badge ID registration (always a technician account; no role picker); show/hide password; inline validation; API error messages; keyboard-safe scrolling. On success the guard sends the user to Home.
- **Tabs — `(app)/(tabs)/_layout.tsx`:** five tabs — Home, Fleet, Scan, Fixes, Profile — with the orange accent only for the active state.
- **Home — `(app)/(tabs)/index.tsx`:** greeting with technician name/badge, fleet counts from `GET /machines`, attention list for `WARNING`/`CRITICAL` ordered by severity (no distance/"nearest" claim), live status updates from socket events for the visible fleet, recent maintenance from `GET /maintenance/history`, and quick actions for Scan, Fixes, History, and the attention list. On network error, show the cached machine list/counts with a stale timestamp.
- **Fleet — `(app)/(tabs)/machines.tsx`:** fetch `GET /machines`, debounced search and category filters, status badges, location/model metadata, and navigation to machine detail. Offline falls back to the cached list. Admins also see an "Admin console" shortcut.
- **Scan — `(app)/(tabs)/scan.tsx`:** explain the value first, then request camera permission on an explicit "Enable camera" action. Use `expo-camera`'s `CameraView` with QR barcode scanning, a viewfinder frame, torch toggle when supported, and a manual machine-ID field as fallback. If permission is denied, show an explanation, a retry when the OS allows it, an "Open settings" action via `Linking.openSettings()`, and keep manual lookup usable. Parse the existing QR payload shape (`{ system: "INDUSXR", machineId, qrIdentifier }`) and plain IDs, normalize/validate length and characters, resolve through `GET /machines/:id` (which matches both `machineId` and `qrIdentifier`), and navigate only after the backend confirms the machine exists. Haptic success, clear unknown-code error, and pause/resume scanning around navigation to prevent duplicates.
- **Fixes — `(app)/(tabs)/fixes.tsx`:** `GET /maintenance/assists` with debounced text search plus severity, category, and machine filters. Cards show severity, category, machine, summary, and affected component; they do **not** claim active-fault state because the global endpoint does not return `isActiveFault`—that badge appears only on machine detail where `/machines/:id/assists` supplies it. Tapping opens `GuideDetailSheet` with causes, 60-second checks, immediate fixes, required PPE/tools, safety warning, and actions to open the machine or start `recommendedProcedureCode`. Catalog responses are cached read-only with a stale timestamp when offline.
- **Machine detail — `(app)/machines/[machineId].tsx`:** `GET /machines/:machineId` plus the live telemetry hook and `GET /machines/:machineId/assists`. Sections: identity/status, live metric tiles with threshold limits and a compact recent-readings chart, active faults with a confirmed "Mark resolved" action (`PATCH /telemetry/faults/:faultId/resolve`) that refreshes state, procedures list, and guide cards. Cached machine bundle renders read-only with a stale banner and disabled write actions while offline. No AR/browser action.
- **Procedure — `(app)/procedures/[procedureCode].tsx`:** `GET /maintenance/procedures/:code` returns the procedure and machine. On mount, after loading the procedure, call `GET /maintenance/sessions/active?machineId=`. If the single active session belongs to the current technician and this procedure, show a Resume card with completed-step count and do not call `POST /sessions` until the technician presses Resume. If it belongs to another technician or another procedure on the same machine, show who/procedure holds the machine and block starting a duplicate. If none exists, "Start guided procedure" creates exactly one session with `{ machineId, procedureCode, executionMode: 'MOBILE' }` (identity comes from the JWT), caches the pointer under the user's badge, and starts at the first incomplete step. Double taps reuse the in-flight promise; a 401/403/409 shows the server message and a 409 refreshes the active session into the holder/Resume state. Completed Step flow shows progress, detailed steps, PPE, expected measurement, dos/don'ts, safety precautions, and linked component; a safety-critical step requires the explicit "I verify that all safety isolation & LOTO checks are physically completed" checkbox before Complete enables; server 400/403 keeps the current step active. On success update the session and advance. The final step shows completion, clears the pointer, refreshes the machine, and links to history or the machine. "Abandon session" (owner, confirmed) calls `PATCH /maintenance/sessions/:id/abort`, clears the pointer, and returns to the procedure overview. Offline allows reading the cached procedure steps only; Start/Resume/Complete/Abandon are disabled until the backend is reachable.
- **History — `(app)/history.tsx`:** `GET /maintenance/history` (optional machine filter), cards for status, procedure, technician, execution mode, **number of completed steps** (not a total — the row has no procedure total), timestamps, and notes, with pull-to-refresh. Refetch on focus so completed/aborted procedures appear. For ADMINS only, an "In-progress sessions" section lists `IN_PROGRESS` rows with a confirmed "Release lock" action calling the abort endpoint.
- **Profile — `(app)/(tabs)/profile.tsx`:** user name, badge, role, API host and connectivity state, logout, app version, and admin links. Logout clears SecureStore, all `indusxr.cache.*` entries, the active-session pointer, and returns through the auth guard.
- **Admin — `(app)/admin/index.tsx`, `(app)/admin/register.tsx`:** visible only to `user.role === 'ADMIN'` (and enforced by the hardened backend). Console shows fleet counts and machines, supports typed-looking destructive confirmation before `DELETE /machines/:id`, and links to registration. The confirmation must say: **"This deletes only the machine record. Its faults, readings, procedures, guides, and maintenance history stay in the database, and re-registering the same machine ID can bring those old records back."** Registration posts the same payload shape as the website (`machineId`, `name`, `category`, `modelNumber`, `manufacturer`, `location`, `specifications`, baseline `components`, `sensorConfig.thresholds`), shows backend field errors, then opens the new machine. No threshold editing UI.

### 6. API and event contract map

Existing read payloads and success shapes are preserved; the only server changes are the safety rules and additions in step 1.

| Need | Contract |
| --- | --- |
| Session | `POST /auth/login`, `POST /auth/register` (always TECHNICIAN), `GET /auth/me` |
| Fleet | `GET /machines`, `GET /machines/:machineId`, `GET /machines/:machineId/assists`, `POST /machines` (ADMIN), `DELETE /machines/:machineId` (ADMIN) |
| Live data | `GET /telemetry/:machineId`, socket `telemetry:update`, socket `fault:detected`, `PATCH /telemetry/faults/:faultId/resolve` (auth) |
| Guides | `GET /maintenance/assists` (`machineId`, `category`, `severity`, `faultType`, `q`), machine assists |
| Procedures | `GET /maintenance/procedures/:procedureCode`, `GET /maintenance/sessions/active?machineId=` (auth), `POST /maintenance/sessions` (auth; `MOBILE` accepted; 409 when machine has an active session), `PATCH /maintenance/sessions/:sessionId/step` (auth, owner/admin), `PATCH /maintenance/sessions/:sessionId/abort` (auth, owner/admin; 409 if completed) |
| Audit | `GET /maintenance/history` (`machineId` optional) |

Base API paths remain `/api`; socket namespace remains `/` with path `/socket.io`. A phone on the same LAN needs the workstation IP (for example `http://192.168.1.20:5000/api`), not `localhost`; the README documents LAN, Android emulator `10.0.2.2`, and iOS simulator `localhost`.

### 7. Tests, builds, and verification

- **Mobile unit tests (`mobile/__tests__/`):**
  - `env.test.ts`: URL normalization, socket origin derivation, socket override, production HTTPS rejection.
  - `qr.test.ts`: JSON `INDUSXR` payload, plain ID, whitespace/case, invalid/oversized/control-character rejection.
  - `telemetry.test.ts`: machine filtering, REST `createdAt` versus socket `timestamp` normalization through `toTelemetryReading`, dedupe by source id/timestamp, sorted append, reading buffer capped at 60, threshold flags, fault dedupe, status mapping, foreground/reconnect snapshot refetch replaces state, socket listener cleanup on unmount.
  - `cache.test.ts`: write/read with savedAt, fallback on network error, stale marker, cache clearing on logout, no auth token in AsyncStorage.
  - `procedureSession.test.ts`: active-session lookup precedes create; resume path never POSTs a new session; no active session POSTs `{ machineId, procedureCode, executionMode: 'MOBILE' }`; double tap creates one request; 409 refreshes the active session and shows the holder/resume state; another technician's or another procedure's active session blocks create; step PATCH body exact; 400/403 keeps current step; owner abort calls abort and clears pointer; offline disables writes.
  - `safety.test.ts`: safety checkbox required only for safety-critical steps, prior-safety local check, blocked completion path, next-step progression.
  - `auth.test.ts`: SecureStore read/write/clear mocked, restore + `/auth/me` validation, network failure keeps cached session, 401 logout.
  - `api.test.ts`: bearer header, backend error extraction, network error wording, bad-credentials 401 from `/auth/login` does not fire the global unauthorized callback, protected-endpoint 401 does fire it.
  - `payloadContracts.test.ts`: fixtures matching actual endpoint shapes assert fixes cards do not read missing `isActiveFault`, history renders only completed-step count, and Home never computes distance/nearest from free-text location.
- **Mobile component tests (`mobile/__tests__/components.test.tsx`):** `SafetyGate` disables completion until checked and renders server rejection; `GuideCard` shows severity/safety warning; `StatusBadge` maps all machine states; permission-denied state shows Open Settings and manual lookup; Admin delete dialog shows the exact retained-records warning and is available only to an ADMIN; machine detail confirms fault resolution, refreshes state, and disables resolve offline.
- **Mobile commands:** `npm test -- --runInBand`, `npm run typecheck`, `npx expo-doctor`, and `npm run export:check` (Metro production bundles for Android and iOS). `expo export` is a bundle check, not a native binary build.
- **Physical-device acceptance (required before any "field-ready" label):**
  - **Target:** Android-first v1 on a physical Android phone supplied by the owner (record exact model, Android version, and tester in the verification log before starting), run through Expo Go against a LAN backend for development or an EAS/internal build against an HTTPS backend for release. iOS configuration is built, but iOS is explicitly **unverified** until an Apple device/tester is available; say so in the handoff. If no phone or hosted HTTPS API is supplied, stop at "bundle-verified only" and do not call the app shipped.
  - **Checklist and pass criteria:** (1) register creates a technician, login restores from SecureStore, expired/invalid token returns to login; (2) camera allow works, deny shows explanation + Open Settings + manual lookup; (3) valid QR opens the right machine and unknown code shows an error; (4) live telemetry updates and reconnect/foreground refetches; (5) airplane mode shows cached read-only data with stale label and disables writes; (6) complete a safety-gated procedure, confirm server 403/400 message and LOCK behavior, verify machine/faults update; (7) kill app mid-procedure and reopen: Resume appears, no duplicate session, Abandon releases machine; (8) admin register/delete warning and delete-then-reregister-same-ID retained-records check; (9) logout clears SecureStore/caches, next launch requires login. All nine must pass on the named device before calling it shipped.
- **Backend/style checks:** add `backend/scripts/verify-backend-safety.mjs` (run from `backend/` so its existing `mongodb-memory-server` devDependency resolves; no new runtime dependency). The script starts an in-memory MongoDB, picks a free TCP port, spawns `node src/server.js` with `MONGO_URI`, `PORT`, `JWT_SECRET`, `UNITY_LAUNCH_SECRET`, and `NODE_ENV=development` (and a second production-mode child with secrets for the 404 checks and a missing-secret spawn that must exit non-zero), waits for `/api/health`, runs all contract checks with Node `fetch`, then kills the child and stops Mongo. Run `cd backend && node scripts/verify-backend-safety.mjs`; verify the live backend still starts and `/api/health` returns connected; verify website login/register/procedure flows with the changed auth rules; `cd frontend && npm run build` passes.
- **Website cleanup checks:** `/assist`, `manifest.webmanifest`, PWA icon/meta references are gone; `/fixes`, `/ar/:machineId`, and existing routes still build; with a browser profile that previously installed the old PWA, one online visit leaves zero service-worker registrations, no `indusxr-quick-assist-v1` cache, and no old assist page after reload.
- **Docs:** root `README.md` gets the mobile quick start and backend auth notes; `mobile/README.md` documents env setup, LAN/emulator hosts, Expo Go use, production HTTPS, commands, offline behavior, and known verification limits.

### Prior art & build-vs-reuse

**Q1 — What already exists, here and outside?**

Here, the platform already has a complete Vite/React website with light design tokens, a quick-assist PWA at `/assist` (the rejected direction), a web camera AR page, and a web fixes catalog. The backend already exposes auth, machines, telemetry/faults, troubleshoot guides, procedures, maintenance sessions, history, and Socket.IO broadcasts; it does not yet have truthful mobile auth/identity or a phone execution mode. There is no React Native, Expo, or native app code in this repository. Outside, Expo/React Native is an established cross-platform stack with official docs for project creation, Router protected routes, camera barcode scanning, encrypted storage, and Socket.IO use from React Native. Capacitor is the main "reuse the existing web app" alternative.

**Q2 — Candidate decisions, license, upkeep, and fit**

| Candidate | Decision | License / upkeep | Security and operational fit |
| --- | --- | --- | --- |
| Expo SDK 58 + React Native + TypeScript + Expo Router | Build the new app using this stack | Expo and React Native packages are permissively licensed (MIT-style) and actively maintained; no copied sample code beyond documented usage | Native navigation, first-party camera and secure storage, one codebase for both stores, supported Socket.IO path in React Native |
| `expo-camera`, `expo-secure-store`, Socket.IO client | Reuse as library dependencies | Permissive open-source packages aligned by `expo install`; official SDK 58 docs checked | Camera permission and barcode scanning are first-class; Keychain/Keystore-backed token storage; documented React Native socket connection and host mapping |
| Capacitor shell around the existing Vite site | Skip | MIT; maintained by Ionic | Fastest path to App Store/Play packaging and would preserve AR/3D, but it is a WebView wrapper rather than a native field app and stays close to the rejected PWA-inside-website model |
| Existing `/assist` PWA | Skip and remove | In-repo code written for this project | Owner explicitly rejected it; keeping both creates two field surfaces, conflicting routes, and duplicate maintenance |
| Flutter or native Kotlin + Swift | Skip | Permissive/standard toolchains | Strong native performance, but a second language or two codebases for a small team; no Flutter or working Android SDK toolchain is set up here |
| Native AR/3D in the first app build | Skip for now | Would use Three.js/R3F native or Unity/AR Foundation and device AR tooling | Valuable but adds asset rendering, tracking, permissions, and physical-device testing unrelated to proving the field-assist app |
| Backend auth/identity hardening + additive MOBILE/active/abort | Build in this plan | In-repo backend, no new dependency | Without it, phone login/admin/LOTO audit is cosmetic and history cannot distinguish phone work; the changes are narrow and testable |

**Q3 — Strongest evidence against the chosen direction**

The strongest case against React Native is that Capacitor could wrap the existing Vite app and keep the existing 3D viewer, AR page, admin screens, and visual design with far less rebuilt UI. React Native duplicates the interface layer, leaves native AR/3D out of this plan, and cannot be fully device-tested in this environment. I still recommend Expo because the owner asked for a full separate app rather than a web shortcut, and the high-value field actions (camera scanning, secure session storage, native tabs, haptics, app lifecycle, resume) are exactly where a browser wrapper feels weakest. The duplication cost is real but bounded: the backend stays shared, and the mobile design tokens are small and reusable. The extra backend hardening is a cost, but leaving it out would make the safety claims false.

**Q4 — What the research changed**

| Decision | Changed (yes/no) | Origin | Note |
| --- | --- | --- | --- |
| Use Expo Router `Stack.Protected` for auth and deep-link guards | yes | external primary source | SDK 58 docs show protected routes automatically redirect unauthenticated deep links and remove protected history when auth drops; replaces a hand-rolled redirect effect |
| Use `expo-camera` `CameraView` and ask permission only on the Scan screen | yes | external primary source | Official camera docs confirm config-plugin permissions and native barcode scanning are supported on Android/iOS |
| Store JWT and user profile in `expo-secure-store` instead of plain AsyncStorage | yes | external primary source | Official SecureStore docs describe encrypted SharedPreferences/Keychain access and session rehydration |
| Derive socket origin from API origin and document device-vs-emulator hosts | yes | external primary source | Socket.IO's React Native guide calls out simulator `localhost` vs Android emulator `10.0.2.2` vs real-device LAN IP |
| Add `MOBILE` audit mode, authenticated active-session/abort APIs, and backend auth/identity hardening | yes | internal peer/code audit | Outside review found fake-admin self-registration, unauthenticated LOTO/fault writes, no resume/abort path, and false `WEB` phone audits against the actual backend |
| Use a self-unregistering cleanup service worker instead of deleting `sw.js` | yes | internal peer/code audit | The old worker/cache would keep serving the rejected PWA on installed phones; the cleanup worker is required for one release |
| Expo Router/TypeScript scaffold and native camera path | no | brief/baseline | Unchanged (justified): confirmed by Expo's create-project docs; no alternative was justified |

External decision shifts: 4. Overlay on existing design: yes (the light palette and editorial typography tokens are carried over from the website redesign, while the screens are new native layouts).

**Q5 — Where the research stopped**

- Budget result: deep tier stopped at the source ceiling (12/12 sources; 12 tool calls: 5 search, 5 verification, 2 substantive, 0 failed; the remaining three drafted fetches were not recorded because the ceiling closed). No open-fork flag was needed because every documented decision is settled at planning level.
- Sources that changed a decision: 4 primary docs (Expo Router protected routes, Expo Camera, Expo SecureStore, Socket.IO React Native). Sources that only confirmed an existing choice: 1 (Expo create-a-project). Search snippets were leads only and are not cited as specs.
- Passes journaled: 0 — the source ceiling terminated the ledger before a pass could be recorded. Invariance check: would another pass flip a disposition, license constraint, or architectural fork? No, because every fetched primary source confirms the chosen stack and the only competing direction (Capacitor) fails the owner's separate-native-app requirement; additional research would refine implementation details, not this decision.

**Verification table**

| Candidate | Kind | Claim Status | URL | HTTP | Cited As Spec | API Fields |
| --- | --- | --- | --- | --- | --- | --- |
| Expo — Create a project | spec_or_doc | verified_live | https://docs.expo.dev/get-started/create-a-project/ | 200 | yes | package_manager=npm; template=default |
| Expo Router — Protected routes | spec_or_doc | verified_live | https://docs.expo.dev/router/advanced/protected/ | 200 | yes | sdk=58; guard_component=Stack.Protected |
| Expo Camera | spec_or_doc | verified_live | https://docs.expo.dev/versions/latest/sdk/camera/ | 200 | yes | package=expo-camera; platforms=android,ios |
| Expo SecureStore | spec_or_doc | verified_live | https://docs.expo.dev/versions/latest/sdk/securestore/ | 200 | yes | package=expo-secure-store; platforms=android,ios |
| Socket.IO — How to use with React Native | spec_or_doc | verified_live | https://socket.io/how-to/use-with-react-native/ | 200 | yes | client=socket.io-client; host_notes=simulator-emulator-lan |

### What it won't do yet

- Asked for: full standalone mobile app with in-app 3D/AR and Unity launch; size: large; leave out: native GLB rendering, camera-tracked AR overlays, and Unity launch/VR are not in this first mobile build. The website keeps AR; the app has no web AR handoff in v1 because that page is not read-only and has no safe phone auth path.
- Not included: offline write queue for maintenance steps, threshold editing UI, demo fault/scenario injection controls in the app, push notifications, and QR-label generation/preview. These are not needed to complete the field-assist loop and stay out of this version's scope.
- Deferred distribution: app-store signing/submission (EAS/Play/App Store accounts and credentials), production OTA update channels, and a CI pipeline that builds native binaries. This version verifies Metro Android/iOS export bundles and, when the owner supplies a phone/hosted HTTPS backend, Expo Go or an internal EAS build; it does not promise a store listing or auto-update path.

- **Unchanged:** the website's `/ar/:machineId`, `/fixes`, `/unity/bootstrap` and `/unity/progress` token flow, and existing read payloads. The Unity component-fault call adds its existing launch token as an Authorization header; it does not introduce a new token type. The Unity developer helper routes keep their current behavior only in local development and return 404 in production. The website remains the desktop workspace.

## Alternatives

- **Capacitor wrapper** — less code and keeps 3D/AR, but is a browser shell and violates the spirit of a separate native app.
- **Flutter** — excellent cross-platform UI, but requires a new language/toolchain and loses reuse of the existing JavaScript types, API client patterns, and team skill set.
- **Native Kotlin + Swift** — best platform integration, but doubles the codebase and delivery work for a field app that mostly presents lists, forms, camera scanning, live metrics, and step workflows.
- **PWA / TWA** — fastest install path, but explicitly rejected by the owner and already in the working tree as the thing being removed.
- **Expo + React Native** — chosen: one TypeScript codebase, SDK 58 protected routing, official camera/secure-store support, and a credible path to EAS builds and store distribution.

## Trade-offs

- Two UI codebases must be maintained; keeping the light theme consistent means copying a small token set, not sharing React components. API types are hand-mirrored in `mobile/src/api.ts` and must follow backend contract changes; `payloadContracts.test.ts` fixtures and the backend contract script are the guard against field drift.
- The plan is no longer backend-frozen: it touches auth/role rules, maintenance/telemetry writes, threshold authorization, the history enum, and adds active/abort endpoints. That costs review time and requires website compatibility changes, but it is what makes admin access and safety audit real.
- The app does not show native 3D/AR, has no web AR handoff in v1, and cannot record safety-gated work offline. Cached read-only data may be stale and is labelled with its saved time.
- The old PWA cleanup worker must remain served for at least one release; deleting it immediately would strand installed PWA users on the old shell.
- Every telemetry tick (`telemetryEngine.js` runs every 3000 ms) is broadcast to all connected clients and filtered on the phone. That is fine for the current seeded fleet of 7 machines (`backend/src/seed/machineCatalogData.js` [measured: 7 machineId entries]) and bounded by keeping only the latest 60 readings per machine on the phone; rooms/per-machine subscriptions and paginated `GET /machines` (currently unpaginated in `machineRoutes.js:13-35`) are the next backend changes if the fleet grows large.
- Native device builds need an Android SDK/Xcode or EAS; bundle exports can be verified here, but a store-ready binary and physical-device acceptance cannot.

## What can't be undone

No database migration or destructive data change is planned, and code can be reverted. Some effects would outlive a simple code revert or happen during testing: phone sessions recorded with `executionMode: 'MOBILE'` become permanent audit rows (relabelling requires a DB update); deleting a machine still leaves its related records, so reusing the ID revives them; installed PWA caches/service workers are removed on phones that visit the updated site, and restoring the old PWA would require reinstalling/redeploying it; and auth hardening that is reverted would reopen the security holes listed above. There is no external messaging, spend, or public release in this plan.

## What's still uncertain

- No physical Android or iOS device, Android SDK, Xcode, or hosted HTTPS backend is present in this environment. Until the owner supplies a named Android phone (model/OS/tester recorded) and either a LAN path or hosted HTTPS API, the app is bundle-verified only and must not be labelled field-ready. iOS remains unverified unless an Apple device is supplied.
- The exact behavior of an already-installed `/assist` PWA picking up the cleanup worker on its next online launch needs a manual browser-profile check; the code path is designed but not yet exercised on a real installed PWA.
- The backend auth fixes expand the approved scope beyond frontend-only work; if the owner rejects any of those changes, the affected safety/admin claims must be removed and a separate decision recorded rather than silently kept.
- The owner has not yet decided whether native 3D/AR/Unity launch must be part of the first mobile release; the "Asked for" line above makes that an explicit gate choice rather than a silent cut.
- Actual device behavior (camera permission prompts, scanning speed, SecureStore restore, Socket.IO over plant Wi-Fi, font rendering, touch ergonomics) remains to be proven by the device checklist.

## Review record

- F1: fixed: added narrow backend auth/identity hardening (register always TECHNICIAN, tokens required for session/step/abort/active/fault/simulate/threshold writes, identity from JWT, no password reset on boot, production secrets required) plus website registration and signed-out procedure updates.
- F2: fixed: added authenticated active-session lookup, resume-before-create flow, locally remembered active-session pointer, owner/admin abandon endpoint that restores machine status from open faults, and kill/reopen/airplane-mode tests.
- F3: fixed: removed the web AR handoff from v1 entirely; no `expo-web-browser` dependency or browser action, and native AR remains an explicit scope choice.
- F4: fixed: added read-only AsyncStorage cache with saved timestamps for machines, machine bundles/faults, guides, and procedures, offline stale banners, disabled writes, logout clearing, and cache tests.
- F5: fixed: kept `sw.js` as a one-release cleanup worker that unregisters, deletes `indusxr-quick-assist-v1` and reloads clients; main triggers updates only, with an installed-PWA upgrade check.
- F6: fixed: admin delete confirmation and plan now state that related records remain and same-ID re-registration revives them; added a delete-then-reregister check.
- F7: fixed: removed unsupported data claims from Fixes, History, and Home and added payload-contract tests for the exact response shapes.
- F8: fixed: added `MOBILE` to the executionMode enum with no migration and mobile sessions now send `MOBILE`; website/Unity modes unchanged.
- F9: fixed: added an explicit Android-first physical-device acceptance target, named readiness criteria, nine-step checklist including permission denial and kill/reopen, hosted-HTTPS requirement, and a hard block on calling the app shipped without sign-off.

## Decision ledger

Review target: `docs/designs/indusxr-field-mobile-app.md` (fixed scope).

Scope record: feature answers: D1 leave out for v1; D2 keep out; D3 keep cut; D4 keep cut; D5 keep cut; D6 keep cut; D7 keep cut; structure: B Smaller arrangement (D8); accepted scope: original approved feature list, routes, contracts and security/error/test/performance fixes unchanged, built with the smaller file/class arrangement in sections 1–4 (no `backend/src/config/secrets.js`; mobile `src/config.ts`, `src/api.ts`, `src/state.tsx`, `src/qr.ts`, `src/realtime.ts`, `src/theme.ts`, `src/ui/base.tsx`, `src/ui/domain.tsx`); plus D9 Unity component-fault dual-token auth with Unity client header, D10 server-enforced single active session per machine across maintenance/Unity creators with abort lock guard, D11 production 404 guard on Unity dev helper routes, D12 jest-expo + React Native Testing Library for the mobile package; pending remedies: none.

### R1: Unity component-fault endpoint protection and identity

Finding: A1, CRITICAL, confidence 9/10, `backend/src/routes/telemetryRoutes.js:87-97`, `unity-client/AR Maintainance System/Assets/Scripts/DigitalTwin/ComponentInspectorController.cs:269-287`, plan `docs/designs/indusxr-field-mobile-app.md:64` and `:207`, reviewer plan-eng-review.

Plan baseline: original working-plan proposal (`docs/designs/indusxr-field-mobile-app.md:64`) adds `requireAuth` to `PATCH /telemetry/:machineId/faults/resolve-component`; `:207` says the Unity token flow is unchanged; `:11` and `:30` say technician identity is derived from the JWT. No owner approval yet (autoplan gate `20261226-mobile-app-cd87` pending).

Runtime evidence: `telemetryRoutes.js:87` has no auth middleware; `:94-96` takes `technicianName`, `technicianBadgeId`, `executionMode` from `req.body`; `:141-147` writes them into `MaintenanceHistory`. `ComponentInspectorController.cs:269-287` sends that PATCH to `/telemetry/{machineId}/faults/resolve-component` with only a Content-Type header (no Authorization) and supplies those identity fields at `:271-279`. The existing launch-token path (`unityRoutes.js:85,112`) uses `verifyUnityLaunchToken` (`authMiddleware.js:25-41`) and the Unity bootstrapper sends `Bearer` for `/unity/bootstrap` and `/unity/progress` (`IndusXRBootstrapper.cs:115-119,258-264`). A plain `requireAuth` therefore returns 401 to the Unity caller and breaks the existing 3D component fault-resolution flow; leaving it open keeps body identity forgeable.

Comparison grid:

| Choice | Current (working plan) | A: Update Unity + token | B: User JWT handoff | C: Leave route open |
| --- | --- | --- | --- | --- |
| Endpoint auth | normal user JWT only via `requireAuth` | normal user JWT or valid Unity launch token (`verifyUnityLaunchToken`); launch token `machineId` must match route; user JWT accepted | normal user JWT only | none |
| Audit identity source | plan says JWT, code still trusts body fields | verified token claims only: user JWT `req.user`, launch token `badgeId`/`technicianName`; body identity ignored | verified user JWT claims only; body identity ignored | body-supplied identity trusted |
| Audit executionMode | body-supplied default `UNITY_DIGITAL_TWIN` | `UNITY_<mode>` from launch token; fixed `WEB` for user-JWT calls | derived from Unity call/handoff; user JWT only | body-supplied |
| Unity client work | none planned, flow breaks | update `ComponentInspectorController` to send the active launch token from the bootstrapper; ~1–2h CC, ~0.5 day human Unity Editor verification | add user-token handoff into deep link and Unity storage; longer-lived user credential exposed; more Unity changes | none |
| Verification | 401 check only | contract script: missing/invalid token 401, matching launch token success, mismatched machineId rejected, body identity ignored, user JWT still accepted; manual Unity Editor check | contract tests plus handoff coverage | none |
| Approved citation | none (gate pending) | pending D9 | pending D9 | pending D9 |

Question D9:
D9 — Project: IndusXR Field. ELI10: The plan adds login protection to the endpoint that the Unity 3D client calls to resolve a component fault and write its audit row. The Unity client currently calls it without any login header and sends the technician name from the app; the plan also says Unity's token flow stays unchanged. Adding plain login protection would break that Unity action, while leaving the route open would let anyone forge audit records. Stakes: a broken Unity 3D fault-resolution flow (existing website/Unity feature) or an unauthenticated write that can invent safety audit records. Recommendation: update the Unity component inspector to send the short-lived Unity launch token it already receives, and let the endpoint accept either a normal user login or that launch token, taking identity and mode only from the verified token. ✅ Existing Unity flow keeps working with real auth; ❌ one Unity script change and a manual Editor check. Net: no open write route, no 12-hour user token copied into Unity. (Completeness: auth + Unity compatibility kept; adds small Unity client work.)

How should the Unity component-fault endpoint be protected?

Header: D9: Unity fault auth
Options:
A) Update Unity + token (Recommended)
Accept a normal user JWT or a valid Unity launch token on PATCH /telemetry/:machineId/faults/resolve-component; verify the launch token machineId matches the route, derive technician name/badge and UNITY_<mode> from the verified token, ignore body identity and body executionMode, and update ComponentInspectorController to send the active launch token. Effort ~1–2h CC and ~0.5 day human Unity Editor verification; preserves the existing Unity flow; small maintenance surface; one Unity script changes.
B) User JWT handoff
Require a normal 12-hour user JWT on the endpoint and add a user-token handoff into the Unity deep link and launch flow. Effort ~half day CC plus Unity Editor verification; keeps one auth type but exposes the longer-lived user credential to Unity and adds more handoff/security surface.
C) Leave route open
Keep resolve-component unauthenticated and trust body-supplied identity, mode, and steps. Zero added work; Unity unchanged, but any caller can resolve component faults and forge MaintenanceHistory audit rows, contradicting this plan's safety and identity claims.

State: approved
Actual answer: A) Update Unity + token (Recommended) — user selected "Update Unity + token (Recommended)" on D9 (2026-12-26).
Accepted scope: Accept a normal user JWT or a valid Unity launch token on PATCH /telemetry/:machineId/faults/resolve-component; verify the launch token machineId matches the route machineId, derive technicianName/technicianBadgeId and executionMode (UNITY_<mode> for launch token, WEB for user JWT) from the verified token, ignore body identity and body executionMode, and update ComponentInspectorController to send the active launch token; contract tests for missing/invalid token 401, matching launch token success, mismatched machineId 403, body identity ignored, and user JWT accepted; manual Unity Editor verification. No change to bootstrap/progress token semantics or response payloads.
History: Prior state: pending; actual answer: unanswered; accepted scope: none (pre-answer D9 record checked by Read before sending).

### R2: Concurrent active maintenance sessions and machine lock

Finding: A2, CRITICAL, confidence 9/10, `backend/src/routes/maintenanceRoutes.js:74-88,138-147`, `backend/src/models/MaintenanceHistory.js:14-35`, `backend/src/models/Machine.js:36-40`, `backend/src/routes/unityRoutes.js:36-44,163-171`, plan `docs/designs/indusxr-field-mobile-app.md:60-63,110`, reviewer plan-eng-review.

Plan baseline: working plan prevents duplicates only in the mobile UI (`:110`) and adds an active lookup that returns the newest `IN_PROGRESS` row for a machine/procedure (`:60`); `POST /maintenance/sessions` creates unconditionally (`:61`), and abort releases the machine from `MAINTENANCE` based only on open faults (`:63`). No owner approval (autoplan gate `20261226-mobile-app-cd87` pending).

Runtime evidence: `maintenanceRoutes.js:74-88` inserts a new `IN_PROGRESS` session without checking existing ones; there is no active-session route; `MaintenanceHistory` has no uniqueness constraint (`MaintenanceHistory.js:14-35`); a machine has one status (`Machine.js:36-40`); step completion sets the machine `OPERATIONAL` and resolves all open faults (`maintenanceRoutes.js:138-147`); Unity `/api/unity/launch-token` and `/api/unity/latest-dev-session` also create `IN_PROGRESS` sessions (`unityRoutes.js:36-44,163-171`). Two overlapping sessions can therefore exist, and aborting or completing one changes machine/fault state while the other is still open.

Comparison grid:

| Choice | Current (working plan) | A: Machine lock across creators | B: Per-procedure lock | C: Client-side only |
| --- | --- | --- | --- | --- |
| Active session limit | none enforced on server | at most one `IN_PROGRESS` per machine across maintenance and Unity creators | at most one per machine+procedure; other procedures on same machine still allowed | none |
| Duplicate POST response | 201 always | 409 `{ message, session: existing }`; existing row untouched | 409 only for same machine+procedure | 201 always |
| Enforcement mechanism | none | shared atomic creation helper with per-machine `Machine.activeSessionId` lock + legacy `IN_PROGRESS` pre-check; lock cleared on completion/abort and stale lock recognized | same helper keyed by machine+procedure | none |
| Active lookup | newest by machine+procedure | `GET /maintenance/sessions/active?machineId=` returns the machine's single active session | lookup by machine+procedure as current plan | none |
| Abort/finish state | abort releases from MAINTENANCE from faults alone; finish clears faults | abort releases machine only when no other `IN_PROGRESS` exists and never clears faults; clear lock on finish | completing one procedure could clear faults while another procedure is active | unchanged |
| Unity creators | launch-token and dev-session create unconditionally | both use shared guard; `launch-token` returns 409 when machine is active; `latest-dev-session` still reuses an existing active session | guard only on same machine+procedure | unchanged |
| Pre-existing duplicate rows | n/a | block new creates with 409 until an admin aborts them through History; no silent mutation or deletion | block same-procedure only | n/a |
| Effort | none | ~3–4h CC + contract race tests; small schema addition | ~3h CC + tests; smaller but leaves cross-procedure safety gap | none |
| Approved citation | none | pending D10 | pending D10 | pending D10 |

Question D10:
D10 — Project: IndusXR Field. ELI10: The plan checks for an already-open maintenance session only in the phone screen, while the server creates a new open session every time it is asked; the Unity launcher also creates sessions. Two technicians or a double-tap on two devices can leave two open procedures on one machine, and then pressing Abandon or finishing one can mark the machine healthy while the other procedure is still open. Stakes: overlapping safety-gated work on one machine and a false "operational"/fault-cleared machine state. Recommendation: make the server allow only one open session per machine, used by both phone and Unity creators, return the existing session on a duplicate, and only let abort release the machine when no open session remains. ✅ One machine can only have one active procedure and abort cannot prematurely release it; ❌ about 3–4 hours of backend work plus tests and small changes to the two Unity server routes. Net: the safety lock becomes real rather than a UI convention. (Completeness: closes the concurrency and state-release gap; leaves per-machine one-active-session invariant.)

How should concurrent active maintenance sessions be prevented?

Header: D10: Active session lock
Options:
A) Machine lock across creators (Recommended)
Enforce at most one IN_PROGRESS session per machine on the server across maintenance POST, Unity launch-token, and Unity latest-dev-session creation, using a shared atomic guard (Machine activeSessionId lock plus a legacy IN_PROGRESS pre-check). A duplicate POST returns 409 with the existing session and leaves it untouched; GET /maintenance/sessions/active?machineId= returns the machine's single active session. Abort releases the machine from MAINTENANCE only when no other IN_PROGRESS session exists and never clears faults; completion clears the lock. Pre-existing duplicate rows block new creates until an admin aborts them, with no silent mutation. Effort ~3–4h CC plus contract race tests; prevents cross-procedure overlap and false machine release.
B) Per-procedure lock only
Allow only one IN_PROGRESS session per machine and procedure, using the same shared guard keyed by machine and procedure. Effort ~3h CC plus tests; smaller, but another procedure can still run concurrently on the same machine and completing/aborting one can release shared machine/fault state while the other is active.
C) Client-side only
Keep the current working plan: the mobile UI blocks duplicate starts, but the server and Unity routes keep creating sessions unconditionally. Zero added work; double-taps across devices or direct API calls can still create overlapping sessions, and abort can release the machine while another session is open.

State: approved
Actual answer: A) Machine lock across creators (Recommended) — user selected "Machine lock across creators (Recommended)" on D10 (2026-12-26).
Accepted scope: Enforce at most one IN_PROGRESS session per machine on the server across maintenance POST, Unity launch-token, and Unity latest-dev-session creation using a shared atomic guard (Machine activeSessionId lock plus legacy IN_PROGRESS pre-check); duplicate POST returns 409 with the existing session untouched; GET /maintenance/sessions/active?machineId= returns the machine's single active session; abort releases the machine from MAINTENANCE only when no other IN_PROGRESS session exists and never clears faults; completion/abort clears the lock; pre-existing duplicate rows block new creates until an admin aborts them with no silent mutation; contract race tests and Unity creator checks.
History: Prior state: pending; actual answer: unanswered; accepted scope: none (pre-answer D10 record checked by Read before sending).

### R3: Unauthenticated Unity development helper endpoints

Finding: A3, CRITICAL, confidence 9/10, `backend/src/routes/unityRoutes.js:14-22,153-190`, `unity-client/AR Maintainance System/Assets/Scripts/Core/IndusXRBootstrapper.cs:44-60,88-108`, plan `docs/designs/indusxr-field-mobile-app.md:11,64-65,208`, reviewer plan-eng-review.

Plan baseline: working plan protects maintenance/telemetry writes and keeps the existing Unity launch/bootstrap/progress token flow unchanged (`:64-65,208`); it does not mention the two unauthenticated helper routes. No owner approval (autoplan gate `20261226-mobile-app-cd87` pending).

Runtime evidence: `GET /api/unity/latest-session` (`unityRoutes.js:14-22`) returns the most recent launch session object including `launchToken` with no auth middleware. `GET /api/unity/latest-dev-session` (`:153-190`) returns a 1-hour launch token for the newest `IN_PROGRESS` session with no auth, or creates a new `IN_PROGRESS` `MaintenanceHistory` row for `MACHINE-001` when none exists (`:163-171`). The Unity bootstrapper calls `latest-dev-session` automatically whenever no deep-link token or configured fallback token exists (`IndusXRBootstrapper.cs:52-59,88-108`), so these routes are not only reachable in the Editor. A production caller could obtain a valid Unity launch token without logging in and advance Unity sessions through `verifyUnityLaunchToken`, bypassing the plan's authenticated session-write claim; the mobile app does not use either route.

Comparison grid:

| Choice | Current (working plan) | A: Dev-only guard | B: Require login + update Unity | C: Leave open |
| --- | --- | --- | --- | --- |
| `/latest-session` | public in every environment | 404 when `NODE_ENV=production`; unchanged in local dev | requires user login (`requireAuth`) and Unity/website caller update | public |
| `/latest-dev-session` | public; returns token or creates session | 404 when `NODE_ENV=production`; unchanged in local dev | requires user login; Unity Editor needs a login-token handoff | public |
| Unity Editor local flow | auto-fetch works | auto-fetch works against local non-production backend | works only after adding token handoff to Unity | works |
| Unity production launch | deep link/config token or auto-fetch | deep link/config token; auto-fetch gets 404 and logs an error | deep link/config token or login handoff | public auto-fetch remains |
| Mobile impact | none | none | none | none; token leak remains |
| Effort | none | ~15min CC + contract tests (404 in production, unchanged in dev) | ~2–3h CC + Unity script/handoff + Editor check | none |
| Approved citation | none | pending D11 | pending D11 | pending D11 |

Question D11:
D11 — Project: IndusXR Field. ELI10: The plan protects the write routes, but two existing Unity helper addresses still give out a Unity launch token (one even opens a maintenance session) without asking anyone to log in. Anyone who can reach a production server could call them, get a valid one-hour token, and use the Unity progress route. Stakes: bypass of the new login protection and forged Unity maintenance progress/sessions in production. Recommendation: make both helpers return 404 when the backend runs in production, while keeping them working on local development machines for the Unity Editor and keeping website deep-link launches the same. ✅ closes the production token leak with almost no work; ❌ production Unity without a deep link must use the website launch or configured token, and the Editor still relies on a local dev backend. Net: dev convenience stays, production hole closes. (Completeness: closes the unauthenticated token/creation path; no new login UI.)

How should the unauthenticated Unity helper endpoints be handled?

Header: D11: Unity helper auth
Options:
A) Dev-only guard (Recommended)
Return 404 from GET /api/unity/latest-session and GET /api/unity/latest-dev-session when NODE_ENV=production; keep their current behavior in local development for the Unity Editor. Unity website deep-link and configured-token launches are unchanged, and mobile is unaffected. Add contract checks that both return 404 in production and latest-dev-session still returns a token in dev. Effort ~15min CC plus tests; closes the production launch-token leak with minimal moving parts.
B) Require login and update Unity
Require a normal user login (requireAuth) on both helper routes and add a login-token handoff to the Unity bootstrapper/Editor flow. Effort ~2–3h CC plus a Unity C# change and manual Editor verification; secure in every environment, but adds credential handling and more Unity surface than needed for developer helpers.
C) Leave open
Keep both helper routes unauthenticated in all environments as today. Zero work; any caller with network access to a production backend can obtain a valid Unity launch token or create an in-progress session without logging in, bypassing the plan's authenticated session-write guarantee.

State: approved
Actual answer: A) Dev-only guard (Recommended) — user selected "Dev-only guard (Recommended)" on D11 (2026-12-26).
Accepted scope: Return 404 from GET /api/unity/latest-session and GET /api/unity/latest-dev-session when NODE_ENV=production; keep current behavior in local development for the Unity Editor; Unity website deep-link and configured-token launches and mobile remain unchanged; contract checks for 404 in production and dev latest-dev-session token.
History: Prior state: pending; actual answer: unanswered; accepted scope: none (pre-answer D11 record checked by Read before asking).

### R4: Mobile test framework

Finding: T1, INFORMATIONAL, confidence 8/10, `backend/package.json:5-9`, `frontend/package.json:5-10`, repo root has no `package.json` or test config, plan `docs/designs/indusxr-field-mobile-app.md:88-89,135-146`, reviewer plan-eng-review.

Plan baseline: working plan adds `jest`, `jest-expo`, `@testing-library/react-native`, `@types/jest` as new `mobile/` devDependencies and a `test` script but no framework choice has an owner answer. Scope gate accepted the original test strategy without selecting a runner.

Runtime evidence: neither `backend/package.json` nor `frontend/package.json` has a test script or JS test runner; there are no test files at root; the new `mobile/` package does not exist. `jest-expo` is Expo's documented preset; the mobile tests in the plan depend on component/hook rendering (`SafetyGate`, `StatusBadge`, camera permission state) plus mocked SecureStore/AsyncStorage/socket APIs.

Comparison grid:

| Choice | Current (working plan) | A: jest-expo + RNTL | B: Vitest + RNTL | C: No mobile unit runner |
| --- | --- | --- | --- | --- |
| Runner/preset | jest-expo listed, unapproved | Expo's official jest-expo preset with React Native Testing Library | Vitest + jsdom with custom RN/Expo transforms | none |
| Component/hook coverage | planned RNTL tests | first-class mocks for Expo/RN modules; component and hook tests run in-process | workable but needs custom config/aliases for RN and Expo native mocks; more fragility | none; only typecheck/export/device checklist |
| Commands | `npm test -- --runInBand` | `npm test -- --runInBand` (Jest) | `npx vitest run` | no test command |
| Proof of safety/resume/offline/auth logic | planned | automated unit/component tests | automated unit/component tests after config | manual device checks only; regressions in safety gate/resume/cache invisible until device testing |
| Effort | config already budgeted | ~1–2h CC preset/config + tests; low maintenance, matches Expo docs | ~2–4h CC transform/mock setup; extra config surface | zero test-infra effort; loses stated automation |
| Approved citation | none | pending D12 | pending D12 | pending D12 |

Question D12:
D12 — Project: IndusXR Field. ELI10: The phone app is a brand-new package and the repository has no test runner yet; the plan lists Jest with Expo's preset for the new tests, but no one has chosen the runner. The tests need to render React Native screens and mock camera, secure storage, and socket behavior. Stakes: test setup friction or missing automated proof for the safety lock, resume, offline, and auth rules. Recommendation: use Expo's jest-expo preset with React Native Testing Library, which is built for Expo SDK 58 modules and covers screens, hooks, and mocked native modules with the least custom configuration. ✅ official Expo test path, matches the already-listed dependencies and `--runInBand` command; ❌ Jest is slower than Vitest and adds the listed dev dependencies. Net: the safety and session tests can actually render components and hooks without custom transform work. (Completeness: full planned automation; no effect on production bundle.)

Which test runner should the new mobile package use?

Header: D12: Mobile test runner
Options:
A) jest-expo + RNTL (Recommended)
Use jest-expo plus React Native Testing Library for the new mobile package, keeping the planned `jest`/`@types/jest` devDependencies and `npm test -- --runInBand` script. Covers unit, hook, and component tests with Expo's official preset and built-in native-module mocks. Effort ~1–2h CC for config and tests; lowest setup and maintenance risk for Expo SDK 58.
B) Vitest + RNTL
Use Vitest with React Native Testing Library and jsdom plus custom React Native/Expo alias and transform configuration. Faster watch mode, but requires extra config and mocks and is not Expo's official preset. Effort ~2–4h CC and more maintenance risk for native-module mocks.
C) No mobile unit test runner
Keep only typecheck, Expo export bundles, backend contract checks, and the physical-device checklist. Zero test-framework work, but safety-gate, resume/abort, offline cache, and auth regression logic have no automated coverage and are only caught by manual device testing.

State: approved
Actual answer: A) jest-expo + RNTL (Recommended) — user selected "jest-expo + RNTL (Recommended)" on D12 (2026-12-26).
Accepted scope: Use jest-expo with React Native Testing Library for the new mobile package, keeping the planned jest/@types/jest devDependencies and `npm test -- --runInBand` script, with Expo's official preset and built-in native-module mocks.
History: Prior state: pending; actual answer: unanswered; accepted scope: none (pre-answer D12 record checked by Read before sending).

Approval readiness: PASS - D9 (A1), D10 (A2), D11 (A3), and D12 (T1) each cite the owner's actual answer in the ledger; A4-A7 are factual corrections within the approved scope; pending remedies: none.

## Scope Challenge

Target: `docs/designs/indusxr-field-mobile-app.md` (fixed scope). Mode: FULL_REVIEW.
Scope result: scope accepted as-is; the accepted scope is the original approved feature, route, contract, security, error, test and performance set, built with the D8 smaller arrangement, plus D9-D12.

Findings:

1. `[CRITICAL] (confidence: 9/10) backend/src/routes/telemetryRoutes.js:87-97 - Adding plain requireAuth to the Unity component-fault PATCH would return 401 to ComponentInspectorController because the Unity client sends no Authorization header, while leaving it open trusts body-supplied technician identity and executionMode.`
2. `[CRITICAL] (confidence: 9/10) backend/src/routes/maintenanceRoutes.js:74-88 - Session creation is unconditional and MaintenanceHistory has no uniqueness guard; maintenance POST and both Unity creators (backend/src/routes/unityRoutes.js:36-44,163-171) can open overlapping IN_PROGRESS sessions, and abort/completion can then release shared machine or fault state while another session is open.`
3. `[CRITICAL] (confidence: 9/10) backend/src/routes/unityRoutes.js:14-22,153-190 - The latest-session and latest-dev-session helpers return or create Unity launch tokens without authentication in every environment, bypassing the plan's authenticated write claims in production.`
4. `[INFORMATIONAL] (confidence: 9/10) backend/src/routes/telemetryRoutes.js:15-31 and backend/src/services/telemetryEngine.js:224-234 - REST readings carry createdAt while socket events carry timestamp, so a mobile hook without one normalizer would drop one time field.`
5. `[INFORMATIONAL] (confidence: 8/10) backend/src/routes/maintenanceRoutes.js:74-88 - Ownership must key on the JWT badgeId against technicianBadgeId (or ADMIN), not on caller-supplied technician fields.`
6. `[INFORMATIONAL] (confidence: 8/10) backend/package.json:5-9 - The backend has no test script; the verification harness must use the existing mongodb-memory-server devDependency and Node fetch against spawned server children, not a new Jest runner.`
7. `[INFORMATIONAL] (confidence: 9/10) docs/designs/indusxr-field-mobile-app.md:146-151 - Expo bundle export is not a native binary build, so store signing, production OTA channels, CI native builds, and a physical-device acceptance handoff must be explicit scope boundaries.`

Dispositions: 1 accepted by D9 (dual-token component-fault auth and Unity header, read back in R1); 2 accepted by D10 (single machine lock across creators, abort/step release rules, read back in R2); 3 accepted by D11 (production 404 guard on Unity helpers, read back in R3); 4 corrected in the plan by the single `toTelemetryReading(raw)` contract shared by REST and socket parsing; 5 corrected to the JWT badgeId-or-ADMIN ownership rule; 6 corrected to `backend/scripts/verify-backend-safety.mjs` with existing dependencies; 7 recorded as explicit defers in NOT in scope and the device-acceptance gate. No pending remedies.

### 1. Architecture review

Two shapes before one (the plan adds a new mobile package and a server session-lock boundary):

- **Shape chosen (D8 smaller arrangement): layered service modules.** Thin Expo Router route files call shared modules: `mobile/src/config.ts` owns environment validation, `mobile/src/api.ts` owns wire types, auth header injection, error extraction and the one telemetry normalizer, `mobile/src/state.tsx` owns SecureStore auth plus read-only AsyncStorage cache and the non-secret session pointer, `mobile/src/qr.ts` owns QR parsing, `mobile/src/realtime.ts` owns socket subscription and bounded telemetry state, and `mobile/src/ui/{base,domain}.tsx` own presentation primitives and domain components. Backend route handlers share one session-creation guard and the auth middleware helpers.
- **Shape alternative: feature-colocated stores.** Each feature folder would own its own hook/store and fetch path (for example `app/(tabs)/scan/useQrScanner.ts`, `app/(app)/machines/[id]/useMachine.ts`, `features/auth/useAuth.ts`), with no central `state.tsx`. This is structurally different because state ownership moves into each feature; it is not a point fix on Shape chosen.

Pick: **Shape chosen**. Its depth argument is that the interfaces hiding the most policy are small: `toTelemetryReading` hides two wire shapes, `state.tsx` hides the SecureStore-versus-AsyncStorage boundary and logout cleanup, and `realtime.ts` hides socket filtering, dedupe, the reading cap and refetch recovery. The feature-colocated shape would make each screen responsible for repeating auth, stale-cache and 401 policy, and would make cross-screen resume state harder to keep consistent. The trade-off is a larger state module; that is preferable to duplicated policy for a small field app. The server lock remains the single authority for active sessions; the phone pointer is only a hint and every procedure screen still checks `GET /maintenance/sessions/active`.

Eight red flags review:

1. **Shallow module:** none; route files are deliberately thin, and the service modules concentrate policy. The API endpoint wrappers exist to hide base URL, token injection, error extraction and unauthorized handling, not to forward bare arguments.
2. **Information leakage:** guarded. Wire timestamp differences stay in `api.ts`; URL and HTTPS rules stay in `config.ts`; the server owns `activeSessionId`. The cache stores data plus `savedAt`, not transport policy.
3. **Temporal decomposition:** none; modules split by ownership (auth/cache, wire, socket, QR, UI), not by load/validate/save steps.
4. **Pass-through method:** endpoint wrappers are boundary adapters with side-effect policy. If an implementation step adds an endpoint wrapper that only forwards identical arguments with no policy, it should be removed.
5. **Split ownership:** token and user belong to SecureStore under `state.tsx`; read cache belongs to AsyncStorage under the same provider; active session belongs to the backend. The local active-session pointer is explicitly non-authoritative.
6. **Two ways to do one task:** one API client, one telemetry normalizer, one session-creation guard. The website retains its existing React code rather than introducing a second mobile data path.
7. **Importable internals:** mobile route files under `mobile/app` import service functions through `@/*`; domain components receive domain types, not raw wire types. The implementation should keep backend route modules from importing each other's internals by placing the shared session guard in a service module.
8. **Hand-synced list:** mobile API types mirror backend payloads by hand across the JS/TS boundary. This is accepted with two drift guards: `payloadContracts.test.ts` fixtures and the backend contract harness; a code generator is not added for this small surface.

Architecture and data flow:

```
[expo-secure-store] <-- token + user --> mobile/src/state.tsx (AuthProvider)
        |                                      |  restore -> GET /auth/me; 401 clears, network error keeps cache
        |                                      +--> AsyncStorage indusxr.cache.* {data, savedAt} (read-only fallback)
        v
mobile/app routes (Stack.Protected; thin screens)
   |-- auth screens --------------------> api.ts -> POST /auth/login|register
   |-- catalog/machine/fixes/history ---> api.ts -> existing GET routes
   |-- Scan -> qr.ts validate ---------> GET /machines/:id -> machine detail
   |-- machine detail -> realtime.ts ---> Socket.IO telemetry:update / fault:detected
   |        normalize(api.toTelemetryReading) -> dedupe/sort/cap -> refetch on mount/foreground/reconnect
   |-- Procedure -> GET /maintenance/sessions/active?machineId=
   |                 POST /maintenance/sessions {executionMode: MOBILE} -> server atomic Machine.activeSessionId lock
   |                 PATCH /sessions/:id/step (owner/admin + safety gate) / PATCH /sessions/:id/abort
   |-- Admin -> POST/DELETE machines -> requireAuth + requireAdmin
   +-- Unity component inspector ------> PATCH /telemetry/:machineId/faults/resolve-component
                                            Bearer launch token or user JWT -> verified identity/mode -> audit row
```

Realistic production failures per new path are listed in Failure modes below; each has a planned test or explicit user-visible handling.

Distribution check: the artifact is built by Expo/Metro; verification is `npx expo-doctor`, `npm run typecheck`, Android/iOS `expo export` bundles and the jest-expo/RNTL suites. The install path is Expo Go or an owner-supplied internal EAS build on a named Android phone; store signing/submission, production OTA channels and CI native-binary builds are deferred under NOT in scope. A bundle export is never called a native build, and the app is not called field-ready or shipped until the nine-step named-device checklist passes. iOS is explicitly unverified without an Apple device.

Architecture finding:

`[INFORMATIONAL] (confidence: 8/10) backend/src/routes/machineRoutes.js:13,38,62 - Existing machine, telemetry and history read routes stay public when only writes are hardened; the mobile login screen is an app gate and does not make those reads confidential.`

Disposition: noted and not remediated in this scope. The approved scope preserves existing read contracts and behavior; no new read exposure is added. Do not describe the login gate as read-data confidentiality. Authenticating existing reads is out of scope because it would change website and third-party behavior and require a separate decision.

### 2. Code quality review

Organization: route files remain thin; reusable mobile behavior lives in `mobile/src/*`; backend auth helpers stay in `middleware/authMiddleware.js`; session creation policy is mandated as one shared helper; additive model changes are limited to `Machine.activeSessionId` and the `MaintenanceHistory` enum/index. The website cleanup is deletion plus a small one-release worker, not a second app. No issues found.

Shared-code rubric: the only justified extraction is the already-approved D10 session-creation guard. Its callers are three real or planned creator boundaries: `POST /maintenance/sessions` in `backend/src/routes/maintenanceRoutes.js:74`, `POST /api/unity/launch-token` in `backend/src/routes/unityRoutes.js:25`, and the creation branch of `GET /api/unity/latest-dev-session` in `backend/src/routes/unityRoutes.js:153`; the two route modules cannot simply duplicate lock checks without risking the exact race D10 forbids. Destination: one server-side helper with no HTTP response logic, returning a created session or the existing active session/conflict marker; callers map that to 201/409. Shared-contract coverage: the race, stale-lock, legacy-duplicate, and release checks in `verify-backend-safety.mjs`. Net lines: `[estimated]` small extraction, roughly tens of lines added and a similar small block removed per creator; total change including tests may grow. Other candidates are rejected: web React DOM components and React Native components are different runtimes; the website and mobile API types remain separate with contract tests, and no cross-language Unity/JS helper is extracted. No new extraction question is opened because D10 already approved the guard; its service placement is an implementation choice within that guard.

Error handling and edges checked: login 401 versus protected-endpoint 401 callback, network failure on auth restore keeps read-only cached session, 409 refreshes active-session holder/resume state, 400/403 on a safety step keeps the step active, 401/403 on Unity component resolve stays visible, production missing secrets fail fast, Unity helpers 404 in production, unknown QR shows an error and does not navigate, offline disables writes, logout clears all caches and the pointer, and the cleanup worker caches nothing. No code-quality findings.

### 3. Test review

Framework detection: no `CLAUDE.md`; root and package test configs absent; `backend/package.json:5-9` and `frontend/package.json:5-10` declare no test script; `git ls-files` found zero tracked test files; `mobile/` does not exist yet. Framework was unknown. Decision T1 resolved through D12: `jest-expo` with React Native Testing Library for the new `mobile/` package, `npm test -- --runInBand`; the backend contract harness remains a Node script using the existing `mongodb-memory-server` devDependency and Node `fetch`.

Coverage map below reflects the tests this plan commits to; the repository currently contains zero test files, so `[*** TESTED]` means planned assertions with edge/error coverage, not executed tests. `[GAP]` means no automated test is planned.

```
CODE PATHS (planned)                                      USER FLOWS (planned)
[+] backend auth/identity/security                        [+] Sign in and restore
  |-- [*** TESTED] register forces TECHNICIAN               |-- [*** TESTED] login/restore/401 logout - auth.test.ts,
  |-- [*** TESTED] JWT/role/ownership 401/403               |                 components.test.tsx, verify-backend-safety.mjs
  |-- [*** TESTED] resolve-component dual token/body ignore |-- [GAP] protected deep link while signed out
  |-- [*** TESTED] production secrets fail fast             |         (manual checklist; no router test planned)
  |-- [*** TESTED] Unity helpers 404 in production
  |-- [*** TESTED] seed idempotency                       [+] QR to machine
  |-- [*** TESTED] threshold admin-only                    |-- [*** TESTED] payload/plain/invalid/oversize - qr.test.ts
[+] backend session lifecycle                              |-- [*** TESTED] permission denial + manual lookup - components.test.tsx
  |-- [*** TESTED] active lookup, atomic create, race       |-- [GAP] real camera permission/hardware (device checklist)
  |-- [*** TESTED] legacy duplicate + stale lock recovery
  |-- [*** TESTED] step ownership/status/final release    [+] Procedure + resume/abort
  |-- [*** TESTED] abort idempotent/no fault clear/lock     |-- [*** TESTED] active lookup, resume never POSTs,
  |-- [*** TESTED] Unity launch/reuse/progress release      |                 double tap, 409 refresh, owner abort, offline
  |-- [*** TESTED] delete then re-register retained rows    |                 - procedureSession.test.ts, safety.test.ts
[+] mobile services                                        |-- [GAP] kill/reopen + live telemetry on named Android
  |-- [*** TESTED] config URL/HTTPS - env.test.ts            |         (manual nine-step device checklist)
  |-- [*** TESTED] API errors/401 callback - api.test.ts   |-- [GAP] full field repair journey (mandatory device acceptance)
  |-- [*** TESTED] SecureStore/cache - auth/cache tests
  |-- [*** TESTED] telemetry normalize/dedupe/cap/refetch [+] Website + PWA regression
  |-- [*** TESTED] components - components.test.tsx          |-- [GAP] installed PWA cleanup + build (manual browser profile check)
[+] website cleanup / Unity client                         |-- [GAP] website auth/route regression (build + manual checks)
  |-- [GAP] cleanup worker path (manual profile check)
  |-- [GAP] Unity C# header path (backend contract + manual Editor)
LEGEND: [*** TESTED] = planned automated assertion coverage (not yet run) | [GAP] = no automated test planned
```

COVERAGE (planned): 23/27 paths (85%) | Code paths: 19/21 (90%) | User flows: 4/6 (67%) | Automated gaps: 4 (all manual-check or device-only) | Existing tests: 0.

Test findings:

- `[INFORMATIONAL] (confidence: 8/10) backend/package.json:5-9 and frontend/package.json:5-10 - no test runner exists in the repository, so the mobile suite needs an explicit runner and the backend checks need an existing-dependency harness.` Approved by D12 (jest-expo + RNTL, read back in R4); backend harness uses Node fetch + existing mongodb-memory-server.
- `[INFORMATIONAL] (confidence: 7/10) docs/designs/indusxr-field-mobile-app.md:147-151 - website PWA cleanup, Unity runtime header handling, and the full field journey are verified only by manual browser/Unity/device checks plus build or backend contract checks; no browser, Unity, or native E2E runner is planned.` Accepted within existing F9/scope: the environment has no Android SDK/Xcode/device/Unity runner, and the plan makes these checks mandatory rather than claiming automated coverage. The test plan artifact records them; no new test decision is opened.

Tests to retire: none. Test Plan Artifact: `C:\Users\akash\.gstack\projects\abhisheksm07-AR-Maintainance-System\akash-main-eng-review-test-plan-20261226-130927.md` (all Edge Cases and Critical Paths carry value cards; Pending Decisions: none).

### 4. Performance review

Assessed scale and hot paths:

- **Telemetry broadcast/fan-out:** `telemetryEngine.js:241-254` runs the simulation tick and broadcasts to all connected clients; the phone filters by machineId and keeps only the latest 60 readings in memory. Current seeded fleet is 7 machines (`backend/src/seed/machineCatalogData.js:10-937` [measured: source count]); simultaneous phone client count is unknown. Fine for this fleet; if the fleet or clients grow, server-side per-machine rooms/subscriptions and server pagination are the next changes. No N+1 or per-tick database write is introduced by this plan.
- **Reads and queries:** `GET /machines/:machineId` already uses `Promise.all` for procedures, faults and a 15-reading limit (`backend/src/routes/machineRoutes.js:49-53`); history is capped at 50 (`backend/src/routes/maintenanceRoutes.js:66`); machine list is unpaginated but the current fleet is small and unchanged. The new compound index on `{machineId, status}` supports active-session and legacy checks; no migration or backfill is needed.
- **Mobile memory/cache:** telemetry buffer is bounded per machine; AsyncStorage caches only last snapshots for lists/bundles/procedures/guides and is cleared on logout; auth storage has no cache duplication. No unbounded in-memory list is planned. Axios uses a 10-second timeout (`docs/designs/indusxr-field-mobile-app.md:95`) so a dead network cannot hold a loading state forever.
- **Slow path:** Expo bundle export and typecheck are build-time only; no production request path is added beyond the existing Express handlers and one lightweight lock query/claim.

Performance finding:

`[INFORMATIONAL] (confidence: 8/10) backend/src/services/telemetryEngine.js:241-254 - Every telemetry tick broadcasts to all socket clients and filtering happens on the phone; this is intentional for the current 7-machine catalog [measured: backend/src/seed/machineCatalogData.js:10-937] but scales with total connected clients rather than subscribed machines.`

Disposition: noted/deferred; no change in this app scope. The plan already documents the buffer cap and names rooms/per-machine subscriptions and pagination as follow-up backend changes if fleet/client scale grows. No measured client count was invented; scale beyond the seeded fleet is unknown.

## Outside Voice

Running the outside voice automatically (standard step). Disable: `gstack-config set codex_reviews disabled`.

CODEX_MODE is enabled in config, but the `codex` CLI is not installed and the native fallback requires a Plan agent type plus TaskStop, neither of which is offered in this host. Outside voice unavailable: Plan agent type not offered, TaskStop not offered. Fix: run under a host that offers the Plan agent type and TaskStop. Continuing to planning decisions and Approval readiness. (OUTSIDE_VOICE_UNAVAILABLE)

Recorded: `codex-plan-review` with `status: unavailable`, `source: none`, `host: opencode`, `outside_provider: codex`, `outside_status: unavailable`, `phase: plan-review`, `unavailable_reason: Plan agent type not offered, TaskStop not offered`. No completed external review, so cross-model tension is skipped and no clean outside result is claimed.

## Final planning decisions

- TODOS.md updates: **None**. No `TODOS.md` exists and no genuine deferral needs a new tracking item; considered extras are listed under NOT in scope.
- Unresolved decisions: **0** in this review. All approved answers are in the Decision ledger above; no pending remedies remain.
- Approval readiness: **PASS**. D9 (R1), D10 (R2), D11 (R3), and D12 (R4) each have an actual owner answer and matching accepted scope; A4-A7 are factual plan corrections; no new consequential decision is left unanswered.
- `/gstack-autoplan` owner approval gate remains external to this review and is still pending; this review does not approve building.

## NOT in scope

- Native 3D/AR rendering, camera-tracked AR overlays, and Unity/VR launch inside the mobile app: deferred so the first native build proves the field-assist loop first.
- Web AR handoff from mobile to `/ar/:machineId`: removed because that page is not read-only and has no safe phone auth path.
- Offline queue for maintenance/fault writes: deferred; offline is read-only with a stale label.
- Threshold editing UI, demo fault/scenario injection, push notifications, and QR-label generation/preview: not needed to finish the field workflow.
- App-store signing/submission, production OTA update channels, and CI native-binary builds: deferred under the distribution boundary; only Metro export bundles and owner-supplied device/internal build acceptance are planned.
- Authenticating existing read endpoints: not added because it changes the preserved website/API read contract; writes and admin actions are hardened.
- Sharing React UI components between website and mobile: rejected because DOM and React Native runtimes are incompatible; only API contracts and design tokens are mirrored.
- Browser E2E, Unity unit-test runner, and native device E2E automation: not added in this environment; manual installed-PWA, Unity Editor, and named Android device checks are mandatory instead.

## What already exists

- Backend read/write routes, seed data, JWT middleware, bcrypt auth and MongoDB models exist and are reused; only narrow auth/identity/lock/abort/enum/index changes are added. Existing machine registration already uses `requireAuth, requireAdmin` (`backend/src/routes/machineRoutes.js:152`), and delete does too (`:229`).
- The Socket.IO telemetry engine, fault model, procedures, troubleshoot guides, history and Unity launch-token flow exist and are reused; the lock guard and abort/active lookup are additive.
- The website light design, Vite app, `/fixes`, `/ar/:machineId`, and existing route behavior are preserved; the rejected `/assist` page and PWA assets are removed, with a one-release cleanup worker replacing the old worker at the same URL.
- New/rebuilt: standalone `mobile/` Expo application, native screens and design tokens, `mobile/src` service modules, mobile tests, backend contract script, and the cleanup worker behavior. The plan adds no third-party runtime service and no UI abstraction across web/native.

## Diagrams

The architecture/data-flow diagram is in Architecture review above. Files with non-trivial behavior that should carry a short inline diagram comment at implementation: the backend shared session guard (active lookup -> claim lock -> pre-check/create -> release on failure; completion/abort release rules) and `mobile/src/realtime.ts` (socket event -> normalize -> dedupe/sort -> cap -> refetch on foreground/reconnect). The handoff trace for active-session ownership is explicit: the server's `Machine.activeSessionId` and `MaintenanceHistory.status` are authoritative; the phone pointer is advisory and both actors (phone and Unity creators) meet at the single server guard.

## Failure modes

| New path | Realistic production failure | Handling and planned coverage | User sees |
| --- | --- | --- | --- |
| Mobile auth restore | Cached token expired or network unreachable on launch | `auth.test.ts` covers 401 clear and network keep; API 401 callback clears session except login/register | Clear login redirect or cached read-only state with stale label |
| QR scan | Camera permission denied or unknown/oversized payload | `qr.test.ts` rejects invalid/large/control input; `components.test.tsx` checks Open Settings + manual lookup | Explicit permission/error message and manual fallback |
| Live telemetry | Missed socket event or reconnect gap | `telemetry.test.ts` covers normalize, dedupe, cap, foreground/reconnect refetch; cached snapshot on refetch failure | Stale/offline banner and refreshed values on reconnect |
| Active session create/resume | Double tap, two devices, stale lock, legacy duplicates | Backend contract race/stale/legacy checks; `procedureSession.test.ts` covers double tap, 409 refresh, resume no-POST, owner abort; UI blocks when offline | 409 state shows holder/Resume or error and never silently duplicates |
| Safety-gated step complete | Server rejects 400/403 or session no longer IN_PROGRESS | Backend contract checks status/owner/safety gates; `safety.test.ts` and component rejection test keep step active | Server message stays visible; Complete does not advance |
| Fault resolve (mobile) | Offline or unauthorized write | `components.test.tsx` disables resolve offline; API 401 callback/logout; server requires auth | Disabled action or clear auth/network error |
| Unity component resolve | Missing/invalid/mismatched launch token or header omission | Backend contract tests 401/403/body-ignore/user JWT; manual Unity Editor check; C# surfaces 401/403 error | Unity button stays usable and shows error; no forged audit row |
| Admin delete/register | Non-admin sees/uses controls or deletes unaware of retained records | Backend already enforces admin; `components.test.tsx` checks visibility, exact warning and cancel; contract re-register check | Exact retained-records warning and backend field errors |
| PWA cleanup worker | Installed old PWA stays on old cache or cache is not deleted | One-release worker has no fetch handler/caches; required manual installed-profile check and website build | Browser update reload leaves no old registration/cache; check is mandatory before release |
| Production secrets/helpers | Missing secret or production helper exposure | Contract harness spawns missing-secret failure and production/dev helper checks | Server fails fast; helpers 404 in production |
| Field acceptance | No device/backend supplied or native build fails on device | Mandatory named-device nine-step checklist; bundle export is explicitly not a native build | App is held at bundle-verified-only and not labelled shipped |

Failure modes: **0 critical gaps flagged** (each path has error handling and planned automated or mandatory manual verification; none is a silent unhandled path).

## Worktree parallelization strategy

Dependency table by module:

| Step | Modules touched | Depends on |
| --- | --- | --- |
| 1. Backend safety/session guard/contracts | `backend/src/{middleware,routes,models,services}`, `backend/scripts`, `backend/.env.example` | - |
| 2. Unity token header | `unity-client/AR Maintainance System/Assets/Scripts/DigitalTwin` | 1 (contract shape) |
| 3. Mobile scaffold/core/screens/tests | `mobile/` | 1 (API contracts; can mock while 1 lands) |
| 4. Website PWA cleanup/compat | `frontend/src`, `frontend/public`, `frontend/index.html` | 1 (registration auth response) |
| 5. Docs and acceptance handoff | `README.md`, `mobile/README.md` | 1, 2, 3, 4 |

Parallel lanes: **Lane A: step 1 -> step 2**; **Lane B: step 3**; **Lane C: step 4**. Launch A, B, C in separate worktrees. Merge all three, then run step 5 sequentially. Conflict flags: shared API contract between A and B/C must be reviewed at merge; docs are shared only in step 5; the current owner workspace has unrelated dirty work from another thread, so implementation must happen in isolated worktrees and must not revert or stage unrelated files. 3 lanes, 3 parallel steps, 1 final sequential step.

## Reality rows

Premise table: `premise | claim | file:line receipt | verdict`

| premise | claim | file:line receipt | verdict |
| --- | --- | --- | --- |
| mobile-absent | No Expo/React Native app exists; plan creates `mobile/` | `docs/designs/indusxr-field-mobile-app.md:83` | VERIFIED (absent) |
| backend-session-unconditional | Session POST creates without active guard and no active route exists | `backend/src/routes/maintenanceRoutes.js:74-88` | VERIFIED |
| unity-session-creators | Unity launch-token and latest-dev-session create IN_PROGRESS rows | `backend/src/routes/unityRoutes.js:36-44,163-171` | VERIFIED |
| unity-helpers-public | latest-session/latest-dev-session have no auth middleware and expose tokens | `backend/src/routes/unityRoutes.js:14-22,153-190` | VERIFIED |
| component-route-open | resolve-component has no auth and trusts body identity/mode | `backend/src/routes/telemetryRoutes.js:87-97` | VERIFIED |
| telemetry-time-shapes | REST readings use `createdAt`; socket events use `timestamp` | `backend/src/services/telemetryEngine.js:224-234` | VERIFIED |
| mongo-fallback-seed-reset | Local Mongo falls back to memory server; seed upserts reset password fields | `backend/src/server.js:54-94` | VERIFIED |
| machine-count | Seed catalog has 7 machineId entries | `backend/src/seed/machineCatalogData.js:10-937` | VERIFIED (source count) |
| pwa-present | Old service worker, manifest and `/assist` route exist in frontend | `frontend/public/sw.js:1-25` | VERIFIED |
| test-infra-absent | Backend/frontend have no test script; no mobile package exists | `backend/package.json:5-9` | VERIFIED |

`unverified=0`

REALITY: premise-table pass 10 premise rows verified with file:line receipts; unverified=0 backend/src/routes/telemetryRoutes.js:87
REALITY: already-done pass git fetch origin main and git log origin/main --since=2026-12-01 returned no commits for mobile/, maintenanceRoutes, unityRoutes, authRoutes, or ComponentInspector; no existing mobile package to reuse docs/designs/indusxr-field-mobile-app.md:83
REALITY: surface-check pass verified Expo Router Stack.Protected, expo-camera CameraView, expo-secure-store, Socket.IO, existing backend route list and Unity header call; no invented CLI flags or routes backend/src/routes/telemetryRoutes.js:15-186
REALITY: binding-decisions pass D9-D12 and A4-A7 are recorded in the Decision ledger with actual answers and scope; no conflicting live decision found docs/designs/indusxr-field-mobile-app.md:255-415
REALITY: numbers pass seeded fleet is 7 machineId entries (`backend/src/seed/machineCatalogData.js:10-937`) and telemetry tick is `3000 ms` from `backend/src/services/telemetryEngine.js:254`; effort estimates are marked approximate, unverified scale is marked unknown
REALITY: deferred-asks pass no linked issue exists; explicit NOT in scope lists native AR/Unity, offline writes, threshold UI, demo injection, push, QR labels and distribution defers docs/designs/indusxr-field-mobile-app.md:206-210
REALITY: pr-count pass no .gstack/ship-policy.json exists; default one PR per wave applied and split into three disjoint lanes after merge docs/designs/indusxr-field-mobile-app.md:158

## Implementation Tasks

Synthesized from this review's findings. Each task derives from a specific finding above. Run with Claude Code or Codex; checkbox as you ship.

Prior task lists on this branch: none.

- [ ] **T1 (P1, human: ~2h / CC: ~20min)** - backend - Harden auth, role, identity, ownership, secrets, and threshold writes
  - Surfaced by: Scope Challenge A1/A3 and F1 - registration role, unauthenticated writes, JWT identity, production secrets, Unity dual-token route
  - Files: `backend/src/middleware/authMiddleware.js`, `backend/src/routes/authRoutes.js`, `backend/src/routes/telemetryRoutes.js`, `backend/src/routes/machineRoutes.js`, `backend/src/routes/maintenanceRoutes.js`, `backend/src/server.js`, `backend/.env.example`
  - Verify: `cd backend && node scripts/verify-backend-safety.mjs` for 401/403, role, identity/mode, secrets and admin checks; live `/api/health`
- [ ] **T2 (P1, human: ~3h / CC: ~35min)** - backend - Enforce one active session per machine with lock recovery, abort release, and supporting index
  - Surfaced by: Scope Challenge A2/D10 and Code Quality shared guard - session lock lifecycle, stale/rollback handling, ownership, machine status, MaintenanceHistory index
  - Files: `backend/src/routes/maintenanceRoutes.js`, `backend/src/routes/unityRoutes.js`, `backend/src/models/Machine.js`, `backend/src/models/MaintenanceHistory.js`
  - Verify: contract checks for race 409, stale/legacy lock, abort idempotency/no fault clear, final release, Unity launch/reuse/progress
- [ ] **T3 (P1, human: ~30min / CC: ~5min)** - unity-client - Send the active Unity launch token from ComponentInspectorController resolve-component calls and surface 401/403 errors
  - Surfaced by: Scope Challenge A1/D9 - Unity component-fault auth and token-derived audit identity
  - Files: `unity-client/AR Maintainance System/Assets/Scripts/DigitalTwin/ComponentInspectorController.cs`
  - Verify: backend contract 401/403/matching token/body ignore; manual Unity Editor resolve-component with 401/403 and success checks
- [ ] **T4 (P1, human: ~2h / CC: ~15min)** - frontend - Retire the rejected PWA cleanly and apply website auth compatibility fixes
  - Surfaced by: Scope record F5 and approved website compatibility scope - cleanup worker, route/meta removal, registration role removal, signed-out procedure state, visible fault auth errors
  - Files: `frontend/src/App.jsx`, `frontend/src/main.jsx`, `frontend/src/components/Topbar.jsx`, `frontend/src/components/Navbar.jsx`, `frontend/src/pages/MainDashboard.jsx`, `frontend/src/pages/LoginRegisterPage.jsx`, `frontend/src/context/AuthContext.jsx`, `frontend/src/pages/MaintenanceProcedurePage.jsx`, `frontend/src/pages/FaultMonitoringPage.jsx`, `frontend/public/sw.js`, `frontend/index.html`, `frontend/src/styles/assist.css`
  - Verify: `cd frontend && npm run build`; installed-PWA profile has zero old registrations/cache after one online visit; manual role/signed-out/error checks
- [ ] **T5 (P1, human: ~6h / CC: ~45min)** - mobile-core - Scaffold IndusXR Field and implement config, API normalization, auth/cache state, QR, realtime, theme, and base/domain UI
  - Surfaced by: Scope Challenge A4 plus D8/D12 and F4/F7 - Expo SDK 58 structure, timestamp normalization, SecureStore/AsyncStorage boundaries, jest-expo preset
  - Files: `mobile/package.json`, `mobile/app.json`, `mobile/tsconfig.json`, `mobile/.env.example`, `mobile/README.md`, `mobile/src/config.ts`, `mobile/src/api.ts`, `mobile/src/state.tsx`, `mobile/src/qr.ts`, `mobile/src/realtime.ts`, `mobile/src/theme.ts`, `mobile/src/ui/base.tsx`, `mobile/src/ui/domain.tsx`
  - Verify: `cd mobile && npm run typecheck && npx expo-doctor && npm test -- --runInBand`
- [ ] **T6 (P1, human: ~8h / CC: ~1h)** - mobile-screens - Build navigation and field screens including procedure resume/abort, admin destructive warning, offline read-only mode, and active-session conflict handling
  - Surfaced by: Scope Challenge A2/D10 client handling plus F2/F6/F9 - Stack.Protected routes, tabs, machine detail, procedure flow, history, profile, admin
  - Files: `mobile/app/_layout.tsx`, `mobile/app/(auth)/login.tsx`, `mobile/app/(auth)/register.tsx`, `mobile/app/(app)/(tabs)/_layout.tsx`, `mobile/app/(app)/(tabs)/index.tsx`, `mobile/app/(app)/(tabs)/machines.tsx`, `mobile/app/(app)/(tabs)/scan.tsx`, `mobile/app/(app)/(tabs)/fixes.tsx`, `mobile/app/(app)/(tabs)/profile.tsx`, `mobile/app/(app)/machines/[machineId].tsx`, `mobile/app/(app)/procedures/[procedureCode].tsx`, `mobile/app/(app)/history.tsx`, `mobile/app/(app)/admin/index.tsx`, `mobile/app/(app)/admin/register.tsx`
  - Verify: RNTL screen/component tests plus the mandatory named Android device checklist when hardware is supplied
- [ ] **T7 (P1, human: ~4h / CC: ~30min)** - mobile-tests - Write jest-expo/RNTL suites including admin-dialog and machine-detail offline/resolve component coverage
  - Surfaced by: Test T1/T2 and D12 - mobile unit/hook/component coverage, payload contract fixtures, offline write assertions
  - Files: `mobile/__tests__/env.test.ts`, `mobile/__tests__/qr.test.ts`, `mobile/__tests__/telemetry.test.ts`, `mobile/__tests__/cache.test.ts`, `mobile/__tests__/procedureSession.test.ts`, `mobile/__tests__/safety.test.ts`, `mobile/__tests__/auth.test.ts`, `mobile/__tests__/api.test.ts`, `mobile/__tests__/payloadContracts.test.ts`, `mobile/__tests__/components.test.tsx`
  - Verify: `cd mobile && npm test -- --runInBand`
- [ ] **T8 (P1, human: ~3h / CC: ~25min)** - backend-tests - Add the backend contract harness covering auth, ownership, secrets, dual-token resolution, dev-helper gating, race 409, stale lock, legacy duplicates, abort/completion release, and seed safety
  - Surfaced by: Scope Challenge A3/A6 and approved contract checks - Node fetch script against spawned development/production children with in-memory Mongo
  - Files: `backend/scripts/verify-backend-safety.mjs`
  - Verify: `cd backend && node scripts/verify-backend-safety.mjs`
- [ ] **T9 (P2, human: ~1h / CC: ~10min)** - docs-verification - Update READMEs and complete bundle, website build, and named Android device acceptance handoff
  - Surfaced by: Scope Challenge A7 and F9 - distribution deferral, env/device instructions, bundle verification limits, physical acceptance checklist
  - Files: `README.md`, `mobile/README.md`
  - Verify: `cd mobile && npm run export:check`; `cd frontend && npm run build`; handoff records model/OS/tester and nine checklist results or states bundle-verified only

## Unresolved decisions

No unresolved decisions in this review (0).

## Completion summary

- Step 0: Scope Challenge - **scope accepted as-is** (FULL_REVIEW)
- Reality rows: **7/7** applicable rows emitted (`PLAN_REALITY` line emitted), **0** unverified premises
- Architecture Review: **1 issue found** (informational read-surface note; no blocker)
- Code Quality Review: **0 issues found**
- Test Review: diagram produced, **4 gaps identified** (manual/device-only), **2 test findings**
- Performance Review: **1 issue found** (informational broadcast scale note; deferred future backend change)
- NOT in scope: written
- What already exists: written
- TODOS.md updates: **None**
- Failure modes: **0 critical gaps flagged**
- Unresolved decisions: **0** in this review
- Outside voice: codex plan-review **unavailable** (source none; Plan agent type not offered, TaskStop not offered)
- Parallelization: **3 lanes**, 3 parallel steps + 1 final sequential step
- Lake Score: N/A (no completeness-scored answer cards in this eng-only review)

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | - | - |
| Outside Review | codex plan review via `/plan-eng-review` | Independent 2nd opinion | 1 | UNAVAILABLE | not completed (Plan agent type/TaskStop unavailable) |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 1 | ISSUES OPEN | 4 issues, 0 critical gaps |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | - | - |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | - | - |

- **OUTSIDE COVERAGE:** provider codex, phase plan-review, host opencode, source none, outside_status unavailable; reason: Plan agent type not offered, TaskStop not offered. No completed outside review; no outside findings claimed.
- **VERDICT:** ENG REVIEW ISSUES OPEN - 4 informational findings mapped to accepted scope/tasks, 0 critical gaps, 0 unresolved decisions; eng review required before implementation.
NO UNRESOLVED DECISIONS
