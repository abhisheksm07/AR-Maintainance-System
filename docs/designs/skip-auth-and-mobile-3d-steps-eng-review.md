# Engineering Review: Dev Skip-Auth, `/mobile-viewer` 404 Fix, & Sessionless Mobile 3D Steps

**Date:** 2026-12-27  
**Target:** `feat/indusxr-field-mobile` (`6710637`) + live backend on port `5000` (`main` PID `11916`)  
**Status:** Awaiting owner approval (`d1`–`d4`)

---

## 1. Root Cause Analysis (Verified on Disk & Live Port `5000`)

### A. Why `/mobile-viewer` is not working right now
- Port `5000` (PID `11916`) is serving **`PBL\backend\src\server.js` (`main`)**, which does **not** mount `/mobile-viewer` or `/assets`.
- Live probes:
  - `GET http://127.0.0.1:5000/api/health` → `200 OK`
  - `GET http://127.0.0.1:5000/mobile-viewer/` → **`404 Not Found`**
  - `GET http://127.0.0.1:5000/assets/models/electric_induction_motor.glb` → **`404 Not Found`**
- Meanwhile, `PBL-feat-indusxr-field-mobile\backend\src\server.js` **already** mounts both `/assets` and `/mobile-viewer` cleanly.

### B. Where login & authorization guards currently live
- **Backend** (env-gated bypass keeps `verify-backend-safety.mjs` green!):
  - `backend/src/middleware/authMiddleware.js`: `requireAuth`, `requireAdmin`, `requireAuthOrUnityLaunchToken`
  - Protected routes: `authRoutes.js:68`, `machineRoutes.js:152,211,229`, `maintenanceRoutes.js:93,112,159,244`, `telemetryRoutes.js:44,68,93`, `unityRoutes.js:110`
- **Website:**
  - `frontend/src/context/AuthContext.jsx` (starts with `user = null`)
  - `frontend/src/pages/MachineLibrary.jsx:112` (`user?.role === 'ADMIN'`)
  - `frontend/src/pages/MaintenanceProcedurePage.jsx:125,314` (`if (!user)`)
  - `frontend/src/pages/MobileARPage.jsx:154` (`if (!user || !machine)`)
- **Mobile:**
  - `mobile/app/_layout.tsx:51-56` (`<Stack.Protected guard={!user}>` / `guard={Boolean(user)}`)
  - `mobile/src/state.tsx` (`AuthProvider` restores SecureStore or signs out)
  - `mobile/app/(app)/history.tsx:81,229,333` (`isAdmin`)

### C. Why mobile had no 3D step animations & required a session
- **No 3D steps:** `frontend/mobile-viewer/main.jsx` never passed `stepChoreography.js`, `choreoPlaying`, `choreoSpeed`, `choreoReplayKey`, `showPartLabels`, or `showEnvironment` into `<InductionMotor3DViewer>`, and `mobile/app/(app)/procedures/[procedureCode].tsx` renders text-only `ProcedureStepCard`s with no WebView stage.
- **Session lock:** `POST /api/maintenance/sessions` was built to lock each machine to one technician at a time (`activeSessionId`), track badge IDs, and enforce sequential LOTO safety gates. On mobile, that blocked you from even stepping through instructions until a session was created.

---

## 2. Architecture & Data Flow

```text
Mobile ProcedureScreen (NO session required by default)
  ├── Local step state: stepIdx, choreoPlaying, choreoSpeed, choreoReplayKey
  ├── Local UI toggles: xray, exploded, showPartLabels, showEnvironment
  ├── MachineModelViewer (WebView) ──► http://<LAN-IP>:5000/mobile-viewer/?machineId=...&mode=3d
  │      └── window.__indusxrViewer.setState({ stepNumber, choreoPlaying, ... })
  │            └── InductionMotor3DViewer + stepChoreography.js (SINGLE source of truth!)
  │      └── postMessage({ type: 'choreoBeat', index, total, caption, progress, finished })
  └── Step details card (instructions, tools, pass criteria, safety checklist, Prev/Next)
```

### Two shapes considered (design-twice)
- **Shape A (chosen): Reuse `frontend/mobile-viewer/` + `stepChoreography.js` behind `window.__indusxrViewer`.** One source of truth for all 47 steps / 100 beats / 12 XR tool props across web and mobile; zero duplicated 3D code; instant updates via `npm run build:mobile-viewer`.
- **Shape B (rejected): Rewrite step choreography in React Native (`expo-gl` / custom JSON interpreter).** Duplicates 1,400+ lines of viewer/prop code and immediately drifts from the website.

---

## 3. Minimal Reversible Implementation Plan

1. **Fix `/mobile-viewer` immediately:**
   - Stop PID `11916` (the `main` backend blocking port `5000`) and run `PBL-feat-indusxr-field-mobile\backend\src\server.js` (or copy the 2 static mounts to `main` if `d1b`).
   - Verify `http://127.0.0.1:5000/mobile-viewer/` and `/assets/models/electric_induction_motor.glb` return `200 OK`.
2. **Reversible dev auth bypass (flag-gated, ALWAYS OFF in production):**
   - **Backend (`backend/src/middleware/authMiddleware.js`):** Add `isAuthBypassed()` = `process.env.NODE_ENV !== 'production' && String(process.env.DEV_SKIP_AUTH || '').trim() === 'true'`. When active, `requireAuth`, `requireAdmin`, and `requireAuthOrUnityLaunchToken` attach `DEV_USER` (`role: 'ADMIN'`, `badgeId: 'ADM-001'`) and call `next()`. Add `DEV_SKIP_AUTH=true` to local untracked `backend/.env` only. Keeps `verify-backend-safety.mjs` passing when flag is unset!
   - **Website (`frontend/src/context/AuthContext.jsx`):** When `import.meta.env.VITE_SKIP_AUTH === 'true'` (set in local `frontend/.env`), auto-initialize `user` as `DEV_USER` (`role: 'ADMIN'`, `badgeId: 'ADM-001'`) and make `logout` stay bypassed or show a banner note. Every page, procedure, Unity launch, and admin screen opens directly with zero login wall.
   - **Mobile (`mobile/src/state.tsx` + `mobile/src/config.ts`):** Add `EXPO_PUBLIC_SKIP_AUTH` (`true` in local `mobile/.env`). When `true` (blocked in strict production HTTPS mode without dev opt-in), `AuthProvider` initializes immediately as `DEV_USER` (`isAdmin: true`, `isRestoring: false`), skipping `(auth)` completely! Keeps existing auth unit tests green when the flag is unset.
3. **3D Step Choreography on Mobile (`frontend/mobile-viewer/main.jsx` + `mobile/src/ui/viewer.tsx` + `mobile/app/(app)/procedures/[procedureCode].tsx`):**
   - Extend `mobile-viewer/main.jsx` to import `getStepChoreography` from `../src/data/stepChoreography.js`, accept `stepNumber`, `choreoPlaying`, `choreoSpeed`, `choreoReplayKey`, `choreoSeek`, `showPartLabels`, `showEnvironment`, and post `choreoBeat` back to native.
   - Extend `MachineModelViewer` props (`stepNumber`, `choreoPlaying`, `choreoSpeed`, `choreoReplayKey`, `choreoSeek`, `showPartLabels`, `showEnvironment`, `onChoreoBeat`).
   - Rebuild `frontend/public/mobile-viewer/` (`npm run build:mobile-viewer`).
   - Update `ProcedureScreen` so it opens **straight into the interactive 3D step walkthrough** with **zero session required** (compact `Play/Pause`, `Replay`, `0.5x/1x/2x`, `X-Ray`, `Explode`, `Labels`, `Bay`, `Prev`/`Next` step buttons, live beat caption, and local checklist ticks below the 3D stage).
   - Keep `POST /api/maintenance/sessions` backend routes intact so session locking & audit history can be re-enabled later without rewriting anything.
   - On `mobile/app/(app)/machines/[machineId].tsx`, add a clear `3D steps` action button linking into the procedure/problem walkthrough.

---

## 4. Failure Modes & Edge Cases
- **Production safety:** `isAuthBypassed()` checks `NODE_ENV !== 'production'`, so setting `DEV_SKIP_AUTH=true` in production has zero effect.
- **Unset flags in automated tests:** All existing Jest tests (`92/92`) and `verify-backend-safety.mjs` run without `DEV_SKIP_AUTH` / `EXPO_PUBLIC_SKIP_AUTH`, so every auth/401/403/safety-gate contract stays 100% tested.
- **Invalid/missing choreography for a step:** `getStepChoreography` returns `null`; viewer still highlights the step's target component and auto-applies `xray`/`explode` cleanly without crashing.
- **Offline mode on ProcedureScreen:** Text steps, checklist, and `Prev`/`Next` still work offline; the 3D stage shows the clear offline banner instead of hanging.
- **Port `5000` conflict:** Restarting stops the old `main` server cleanly before launching the `feat` backend.

---

## 5. Decisions Needed

- **D1 — Where to run the changes & fix port `5000`:**
  - **`d1a` (recommended):** Apply changes on `feat/indusxr-field-mobile`, stop PID `11916` (`main`), and start `PBL-feat-indusxr-field-mobile\backend` on port `5000` so `/mobile-viewer/` and `/assets/` return `200 OK` immediately.
  - `d1b`: Also merge `feat/indusxr-field-mobile` into `main` so both folders have `/mobile-viewer/` and mobile code.
- **D2 — How auth bypass should be controlled:**
  - **`d2a` (recommended):** Explicit env flag (`DEV_SKIP_AUTH=true`, `VITE_SKIP_AUTH=true`, `EXPO_PUBLIC_SKIP_AUTH=true`) set in local `.env` files only, hard-disabled when `NODE_ENV === 'production'`. Preserves all auth tests and lets you turn auth back on in 10 seconds.
  - `d2b`: Hard-remove `requireAuth` / `requireAdmin` / login screens everywhere (destructive — breaks `verify-backend-safety.mjs` and auth tests).
- **D3 — Procedure sessions on mobile (and web):**
  - **`d3a` (recommended):** Make **mobile** `ProcedureScreen` default to instant sessionless 3D step walkthrough (no `POST /maintenance/sessions` lock), while keeping the backend session API intact for future audit logging.
  - `d3b`: Remove the session requirement on **both** mobile and website `MaintenanceProcedurePage.jsx` right now (pure local step walkthrough on both).
- **D4 — Mobile 3D viewer controls scope:**
  - **`d4a` (recommended):** Include `Play/Pause`, `Replay`, `Speed (0.5x/1x/2x)`, `X-Ray`, `Explode`, `Labels`, `Bay`, `Prev`/`Next` step, and live beat caption right in `ProcedureScreen`.
  - `d4b`: Minimal `Play/Pause`, `Replay`, `Prev`/`Next` only (skip `Labels`/`Bay`/`Speed` toggles on mobile).

---

## 6. Test Plan (Post-Approval)
- Backend: `node scripts/verify-backend-safety.mjs` (flags unset → 401/403 contracts still green) + live probe with `DEV_SKIP_AUTH=true` confirming `/api/health`, `/mobile-viewer/`, `/assets/models/electric_induction_motor.glb`, and `GET /api/auth/me` return `200`.
- Frontend: `npm run build` + `npm run build:mobile-viewer` cleanly exit `0`.
- Mobile: `npm test -- --runInBand` (existing 92 + new tests for `EXPO_PUBLIC_SKIP_AUTH=true`, `choreoBeat` bridge, and sessionless 3D `ProcedureScreen`), `npm run typecheck`, `npm run export:check`.
