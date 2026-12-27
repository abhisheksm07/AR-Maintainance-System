# IndusXR Field — Remaining Work & Handoff Plan

**Last updated:** 2026-12-27  
**Current status:** **Code-fixed, reconciled & APK-build verified — NOT field-ready, NOT store-ready, NOT production-complete**

- Main repo: `C:\Users\akash\Desktop\7 th sem\PBL` (`main` @ `f7e897e`, `.gitignore` updated with `*.apk`)
- Feature worktree: `C:\Users\akash\Desktop\7 th sem\PBL-feat-indusxr-field-mobile`
- Feature branch: `feat/indusxr-field-mobile` @ **`6710637`** (includes `6aecfb6` review fixes + merge of `main` `f7e897e` + rebuilt `mobile-viewer`)
- Local test build backup: `C:\ixm\m\android\app\build\outputs\apk\release\app-release.apk` *(built before `6aecfb6`/`6710637`; rebuild APK before final sign-off if you want the review fixes inside the binary)*

> **Important:** The screenshot/UI is not the remaining problem. The code, automated checks, and an installable Android test APK are built. What remains is **device acceptance, production hardening, final git cleanup, and an explicit decision on how far AR must go**.

---

## 1. What is already done

### Implemented
- Mobile app screens/flows: login, registration, dashboard, fleet search/filter, QR scan + manual lookup, machine detail, fixes catalog, safety-gated procedures, maintenance history, profile, admin machine management.
- Machine detail now embeds the existing Three.js 3D viewer through `react-native-webview`.
- 3D controls: orbit/pinch, X-ray, exploded view, selectable parts.
- AR rear-camera overlay screen with scale, spin, reset, and camera-permission recovery.
- Backend public static routes:
  - `/mobile-viewer` — built Vite viewer bundle
  - `/assets` — GLB models and HDRI environment assets
- Production URL validation rejects plain HTTP by default; local LAN test build uses explicit `EXPO_PUBLIC_ALLOW_INSECURE_HTTP=true` opt-in.
- Offline behavior remains read-only; no offline write queue.
- Website routes/behavior, backend contracts, Socket.IO telemetry, `/fixes`, safety gates, and light theme were retained.

### Verified locally (as of 2026-12-27, commit `6710637` on `feat/indusxr-field-mobile`)
| Check | Result |
| --- | --- |
| `cd mobile && npm test -- --runInBand` | **11 suites, 92 tests passed** (includes new public-HTTP rejection test) |
| `cd mobile && npm run typecheck` | Passed (`tsc --noEmit`) |
| `cd mobile && npm run export:check` | Passed (Android `3624` modules & iOS `3629` modules exported) |
| `cd backend && node scripts/verify-backend-safety.mjs` | Passed |
| `cd frontend && npm run build` | Passed (`1715` modules, `6.88s`) |
| `cd frontend && npm run build:mobile-viewer` | Passed (`index-CriAbiDC.js`, `355ms`, built from reconciled latest viewer) |
| `git ls-files "*.apk"` & `origin/main` APK check | Empty (zero APKs tracked or in `origin/main` history) |
| `git show-ref` rewrite backup cleanup | `refs/original/refs/heads/main` deleted; reflogs expired; `git gc --prune=now` complete |
| Earlier `npx expo-doctor` & static-mount probes | 20/20 checks passed; `/mobile-viewer/` & GLB returned 200 locally *(re-run after rebuilding APK/server restart if desired)* |

### Current git snapshot
- `main` is at `f7e897e` (`origin/main` synced & APK-free); local `main` working tree has `*.apk` added to `.gitignore`, plus `REMAINING_WORK.md` and `docs/designs/remaining-work-autoplan.md`.
- `feat/indusxr-field-mobile` is **clean and committed** at **`6710637`** (unmerged to `main` per `d1a`):
  - `6aecfb6`: all 6 `/gstack-review` fixes + `*.apk` in `.gitignore` + offline AR notice + inline data-URI favicon.
  - `6710637`: merged `main` (`f7e897e`) cleanly — keeps `main`'s latest `InductionMotor3DViewer.jsx` (all-part labels, fault animations, step choreography, connected industrial bay) + `feat`'s `onReady`/`onError` callbacks, `MaintenanceProcedurePage.jsx` `!user` sign-in guard placed after hooks, `IndusXRBootstrapper.cs` `ActiveLaunchToken` + `choreographyPlayer`, and fresh `frontend/public/mobile-viewer/assets/index-CriAbiDC.js`.
- `refs/original/refs/heads/main` (`0337af2`) has been **deleted and pruned** (`git gc --prune=now`).
- **Completed review fixes (2026-12-27):**
  - `mobile/src/ui/viewer.tsx`: filtered `onHttpError` so `/favicon.ico` and non-main/non-GLB subresource 404s never crash the 3D/AR view; locked `originWhitelist` & `onShouldStartLoadWithRequest` to backend origin; reset `ready`/`error` when `viewerUrl` changes.
  - `frontend/mobile-viewer/index.html`: added `<link rel="icon" href="data:," />`.
  - `mobile/src/config.ts` & `mobile/__tests__/env.test.ts`: scoped `EXPO_PUBLIC_ALLOW_INSECURE_HTTP=true` strictly to loopback/RFC1918 LAN hosts.
  - `mobile/app/(app)/ar/[machineId].tsx`: added explicit offline notice when cached machine opens without network.

---

## 2. Blocking work before the app can be called complete

### P0 — Commit and freeze the feature work *(DONE on `feat/indusxr-field-mobile` @ `6710637`)*
- [x] Review the uncommitted changes on `feat/indusxr-field-mobile` (`/gstack-review` completed; 6 findings fixed).
- [x] Reconcile `main` (`f7e897e`) into `feat/indusxr-field-mobile` and rebuild `frontend/public/mobile-viewer/`.
- [x] Re-run automated checks (Jest 92/92, `tsc --noEmit`, `export:check`, backend safety harness, frontend + viewer builds).
- [x] Commit the viewer, AR screen, backend mounts, config opt-in, fixes, tests, and docs on the feature branch (`6aecfb6`, `6710637`).
- [x] Keep the branch unmerged until the owner explicitly approves merging it into `main` (`d1a`).
- [x] Do **not** add any `.apk` file to git (`git ls-files "*.apk"` verified empty).

### P0 — Finish repository hygiene *(DONE)*
- [x] Add `*.apk` to `.gitignore` (both `feat/indusxr-field-mobile` committed in `6aecfb6` and `main` working tree).
- [x] Verify no APK is tracked (`git ls-files "*.apk"` returned empty).
- [x] Confirm `origin/main` has zero APK commits (`git log origin/main --oneline -- "*.apk"` returned empty).
- [x] Remove local rewrite backup `refs/original/refs/heads/main`, expire reflogs, and run `git gc --prune=now`.
- [ ] Optional: commit `.gitignore` on `main` (or wait for the approved merge of `feat/indusxr-field-mobile`) and push `feat/indusxr-field-mobile` when ready.

### P0 — Physical Android acceptance
No physical Android device run has been completed. All 10 checklist items below must pass on a named device before the app can be called field-ready.

Record before testing:
- Device model: `________________`
- Android version: `________________`
- Tester: `________________`
- Backend target (LAN or HTTPS): `________________`
- Build/run method (Expo Go or internal build): `________________`

- [ ] **1. Auth lifecycle** — Register creates a `TECHNICIAN`; login persists; reopening the app restores the session from SecureStore; an expired/invalid token returns to login.
- [ ] **2. Camera permission** — Allowing camera works; denying shows the explanation, `Open Settings`, and manual machine lookup still resolves a machine.
- [ ] **3. QR resolution** — A valid IndusXR QR opens the correct machine; an unknown/invalid code shows a clear error.
- [ ] **4. 3D model and AR overlay** — Machine detail shows the interactive 3D model (orbit/pinch, X-ray, exploded view, part selection); pressing `Open AR camera overlay` shows the rear camera with the transparent model overlay and scale/spin/reset controls; blocking camera permission shows recovery actions and never a black screen; all seeded machine GLBs load.
- [ ] **5. Live telemetry** — Readings update over Socket.IO; reconnect and app foregrounding refetch the telemetry snapshot.
- [ ] **6. Offline read-only mode** — Airplane mode shows cached data with the stale timestamp; write actions (fault resolve, procedure actions, admin writes) are disabled.
- [ ] **7. Safety-gated procedure** — Completing a safety-critical step without verification is blocked, including surfacing server `400/403` messages; completing with verification works and machine/fault state updates.
- [ ] **8. Interrupted procedure** — Kill the app mid-procedure and reopen; `Resume` appears, no duplicate session is created; `Abandon` releases the machine lock.
- [ ] **9. Admin destructive flow** — Admin can register a machine; delete shows the exact retained-records warning; deleting and re-registering the same ID surfaces the retained old records.
- [ ] **10. Logout hygiene** — Logout clears SecureStore and all `indusxr.cache.*` entries including active-session pointers; the next launch requires login.

Also check on-device:
- WebGL performance/frame rate in Android WebView and touch-orbit/pinch feel.
- AR camera alignment preview and transition back to 3D.
- Font rendering, safe areas, and touch ergonomics.
- No crashes during permission changes, rotation/reopen, or offline/online transitions.

### P0 — Decide the real AR requirement *(SIGNED OFF — `d3a`)*
The current AR screen is a **rear-camera overlay alignment preview**, not depth-tracked ARCore/ARKit world AR.

- [x] Product owner signed off (`d3a`, 2026-12-27): camera-overlay alignment preview satisfies v1; true depth-tracked ARCore/ARKit world tracking is deferred to v2.

### P0 — Production backend and HTTPS
- [ ] Deploy the backend at an HTTPS URL with a valid certificate.
- [ ] Set production environment values:
  - Strong unique `JWT_SECRET` and `UNITY_LAUNCH_SECRET`
  - `MONGO_URI` pointing to a persistent MongoDB instance
  - `CLIENT_ORIGIN` / allowed origins for the deployed website and Socket.IO
  - `NODE_ENV=production`
  - Strong production seed credentials; do not use default demo passwords
- [ ] Verify behind reverse proxy/TLS:
  - `/api/health`
  - login/register
  - Socket.IO over WSS
  - `/mobile-viewer/` and `/assets/models/*.glb`
  - proper MIME types for GLB/HDRI and asset caching
- [ ] Ensure the backend port is reachable only as intended through the production ingress; keep firewall rules minimal.
- [ ] Configure MongoDB backups, process supervision/restart policy, logs, and basic monitoring.
- [ ] Verify no `.env`, config, or backend source files are exposed by the static mounts.

### P0 — Mobile production configuration and signing
- [ ] Set the production API URL to HTTPS, e.g. `https://your-host.example/api` (and socket URL only if it differs).
- [ ] Remove `EXPO_PUBLIC_ALLOW_INSECURE_HTTP=true` from production builds.
- [ ] Confirm production bundling rejects plain HTTP and does not include `android:usesCleartextTraffic="true"`.
- [ ] Replace the local debug signing with a release keystore/EAS signing setup.
- [ ] Build and test an Android App Bundle (`.aab`) / release APK, not only the debug-signed test APK.
- [ ] Bump `versionCode`/build number for releases and verify app version/name/icon/splash.
- [ ] Prepare Play Console listing/privacy policy/data-safety declarations if publishing to a store.
- [ ] Run an internal/closed testing track install from the production-signed build.

### P0 — iOS verification (if iOS is in scope)
- [ ] Run on macOS/Xcode with a simulator and a physical iPhone.
- [ ] Verify camera permissions, QR scanning, WKWebView 3D rendering, AR overlay permission/fallback, SecureStore, and logout cleanup.
- [ ] Verify iOS bundle identifier/signing/provisioning and App Store privacy descriptions.
- [ ] If no Apple device/toolchain is available, keep iOS marked **unverified** in all status claims.

---

## 3. Remaining non-blocking / deferred v1 items

These were explicitly deferred in the mobile README unless scope changes:
- Unity launch integration.
- True ARCore/ARKit world tracking and plane anchoring.
- Threshold editing on mobile.
- Offline write queue.
- Demo fault injection.
- Push notifications.
- QR label generation.
- Production store submission and OTA update channels.
- CI native binary builds.

---

## 4. Release path checklist

- [x] Feature branch committed and reviewed (`6aecfb6`, `6710637`).
- [x] All automated checks green on the final commit (Jest 92/92, `tsc --noEmit`, `export:check`, backend safety, frontend & viewer builds).
- [x] `*.apk` ignored; no large APK binaries in git history (`refs/original/refs/heads/main` deleted & pruned).
- [x] AR scope decision signed off (`d3a`: camera-overlay preview accepted for v1).
- [ ] HTTPS production backend verified from the mobile network.
- [ ] All 10 physical Android acceptance items pass and are recorded with device details (rebuild APK from `6710637` if testing the standalone binary).
- [ ] Production-signed AAB/APK installed and smoke-tested.
- [ ] iOS verified or explicitly marked out of scope/unverified.
- [ ] Store/privacy/signing requirements completed if distributing publicly.
- [ ] Only then update status to **field-ready / shipped** and merge `feat/indusxr-field-mobile` into `main`.

---

## 5. Quick local test setup commands

### Backend on LAN
From `PBL-feat-indusxr-field-mobile\backend`:
```powershell
npm install
npm run seed
npm run dev
```
Confirm the phone and PC are on the same Wi-Fi and allow inbound TCP port `5000` through Windows Firewall. Test from the phone browser:
```text
http://<PC-LAN-IP>:5000/api/health
http://<PC-LAN-IP>:5000/mobile-viewer/
```

### Restore the existing test APK
Only after adding `*.apk` to `.gitignore`:
```powershell
Copy-Item 'C:\ixm\m\android\app\build\outputs\apk\release\app-release.apk' 'C:\Users\akash\Desktop\7 th sem\PBL\IndusXR-Field-test.apk'
```
Install on a connected Android device:
```powershell
adb install -r 'C:\Users\akash\Desktop\7 th sem\PBL\IndusXR-Field-test.apk'
```

### Re-run verification
```powershell
cd 'C:\Users\akash\Desktop\7 th sem\PBL-feat-indusxr-field-mobile\mobile'
npm test -- --runInBand
npm run typecheck
npx expo-doctor
npm run export:check

cd '..\backend'
node scripts/verify-backend-safety.mjs

cd '..\frontend'
npm run build
```

---

## 6. Bottom line

**Complete at code/git level?** **Yes.** `feat/indusxr-field-mobile` (`6710637`) is reconciled with `main` (`f7e897e`), includes all 6 review fixes + rebuilt `mobile-viewer` (`index-CriAbiDC.js`), passes automated checks (`92/92` Jest, `tsc`, `export:check`, backend safety, frontend & viewer builds), ignores `*.apk`, and has old APK backup refs pruned.

**Complete as a field-ready product?** **No.** The remaining hard gates are owner/device-only:
1. Physical Android acceptance of all 10 items on a named phone (note: existing `C:\ixm\m\...\app-release.apk` predates `6aecfb6`/`6710637`, so test via Expo/updated build for the latest fixes).
2. HTTPS production backend and production-signed `.aab`/APK build.
3. iOS verification on macOS/Xcode + iPhone (currently **unverified** / deferred for Android v1).
4. Optional merge of `feat/indusxr-field-mobile` into `main` & push to remote once acceptance passes.

Until those are done, the accurate status is **code-fixed, reconciled & APK-build verified — not field-ready or store-ready**.
