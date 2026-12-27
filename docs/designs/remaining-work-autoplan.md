# IndusXR Field — Remaining Work Autoplan

**Date:** 2026-12-27  
**Branch baseline:** `main` @ `f7e897e` · `feat/indusxr-field-mobile` @ `08ab00f` + 18 modified / 9 untracked files (merge base `e8d01f6`, divergence `2 1`)  
**Source:** [REMAINING_WORK.md](../../REMAINING_WORK.md) + `/gstack-review` findings (3 critical, 3 informational)

---

## ELI5

The IndusXR Field Android app and its 3D/AR viewer are already built and pass automated checks, and a local test APK exists. Before anyone can rely on it in a factory, there are two separate buckets of remaining work. First, there is code and git cleanup we can do right now: ignore `.apk` files, fix three real bugs we just caught in review, bring the mobile branch up to date with the latest 3D viewer on `main`, and rebuild the embedded viewer bundle. Second, there are real-world checks only you (with a phone, server, keystore, and Apple device) can finish: testing 10 flows on a physical Android phone, deploying an HTTPS backend, signing a production `.aab`, and deciding whether the camera-overlay AR preview is enough for v1. This plan completes every item in the first bucket cleanly, keeps unverified claims honest, and hands you a tight checklist for the second bucket.

---

## Before → after

| Area | Before | After (on approved agent work) |
| --- | --- | --- |
| `.gitignore` & APK hygiene | `*.apk` missing from `.gitignore`; `refs/original/refs/heads/main` holds old APK blobs | `*.apk` ignored; `git ls-files "*.apk"` verified empty; backup ref pruned if approved (D2a) |
| Mobile WebView `onHttpError` | Any subresource 404 (e.g. `/favicon.ico`) kills the 3D/AR view with a red error card | Only fatal document/GLB failures surface the error card; inline data-URI favicon added |
| `EXPO_PUBLIC_ALLOW_INSECURE_HTTP` | Allows plain `http://` to **any** public hostname in release bundles | Restricted strictly to loopback / RFC1918 LAN hosts; unit test proves public `http://` stays blocked |
| WebView origin & machine switch | `originWhitelist={['*']}`; `ready` stays `true` when switching machines in place | Origin locked to backend origin; `ready`/`error` reset on `viewerUrl` change |
| Offline AR state | Renders WebView against unreachable server and shows generic error | Shows explicit offline notice explaining GLBs are not cached offline |
| Branch divergence (`main` ↔ `feat`) | `feat` has stale 965-line `InductionMotor3DViewer.jsx` & pre-`41df395` viewer bundle | Reconciled with `main`'s 1,419-line viewer (+ `onReady`/`onError`), shared files resolved, `mobile-viewer` rebuilt, committed |
| `REMAINING_WORK.md` | Missing divergence/conflict details & review bugs | Updated to exact verified status + crisp owner-only checklist |

---

## Why it matters

- Without fixing `onHttpError`, opening the 3D/AR view on a real Android phone risks showing a false red error overlay on `/favicon.ico` 404s.
- Without reconciling `main` and `feat/indusxr-field-mobile`, committing/merging `feat` would either ship a stale 3D viewer (missing part labels, fault animations, step choreography, and connected bay) or cause painful conflicts in `InductionMotor3DViewer.jsx`, `MaintenanceProcedurePage.jsx`, and `IndusXRBootstrapper.cs`.
- Without restricting `EXPO_PUBLIC_ALLOW_INSECURE_HTTP=true` to LAN/loopback hosts, an accidental CI env leak could silently ship JWT bearer tokens over unencrypted HTTP to a public server.

---

## What caused this work

User handed over `REMAINING_WORK.md`, requested `/gstack-review` (which uncovered 3 critical + 3 informational issues and `2 1` branch divergence), and asked to complete the remaining work via `/gstack-autoplan`.

---

## Big decisions

1. **D1 — Reconciliation & commit target for `feat/indusxr-field-mobile`**
   - **`d1a` (recommended):** Reconcile `main` (`f7e897e`) into `feat/indusxr-field-mobile` (preserving `main`'s latest 3D viewer + `feat`'s `onReady`/`onError`, resolving `MaintenanceProcedurePage.jsx` & `IndusXRBootstrapper.cs`), apply all 6 review fixes + unit tests, rebuild `frontend/public/mobile-viewer/`, re-run automated checks, and **commit on `feat/indusxr-field-mobile` only** (keeps `main` untouched until you test on Android and approve merge).
   - `d1b`: Do all of `d1a`, **plus merge `feat/indusxr-field-mobile` into `main`**. *(Higher risk before physical Android acceptance.)*
   - `d1c`: Update only `.gitignore` and `REMAINING_WORK.md` on `main`; leave `feat/indusxr-field-mobile` untouched.

2. **D2 — Old APK history backup ref (`refs/original/refs/heads/main` → `0337af2`)**
   - **`d2a` (recommended):** Delete `refs/original/refs/heads/main`, expire reflogs, and run `git gc --prune=now` (we already confirmed `origin/main` has zero APK commits).
   - `d2b`: Keep `refs/original/refs/heads/main` for now as a local backup.

3. **D3 — v1 AR scope sign-off**
   - **`d3a` (recommended):** Accept the current rear-camera overlay alignment preview for v1 (matches WebAR; zero extra native SDK complexity; keep ARCore/ARKit world tracking deferred to v2).
   - `d3b`: Schedule a separate native ARCore/ARKit phase as a v1 blocker.

4. **D4 — Production & store scaffolding scope**
   - **`d4a` (recommended):** Keep scope tight — do not add speculative config files; document exact owner-only gates (Android 10-point test, HTTPS backend, release keystore/`.aab`, iOS status).
   - `d4b`: Also add `mobile/eas.json` and `docs/DEPLOY_MOBILE_PROD.md` (templates only, zero secrets) to speed up your eventual production build.

**Bigger outcome (recommended off):** Automated GitHub Actions workflow + Playwright/Detox smoke tests + EAS build pipeline for every PR (`android` + `backend` + `frontend` viewer bundle drift check). Worth adding later, not required to close `REMAINING_WORK.md` right now.

---

## Implementation plan

### Single-pass reviews

- **CEO:** Completing all code/git blockers in one pass unlocks real physical-device testing immediately instead of wasting a device test session on stale 3D code or false `/favicon.ico` errors. Bigger outcome (CI/EAS automation) stays optional and off.
- **Engineer:** Reconcile `main` into `feat` **before** rebuilding `mobile-viewer` so the generated bundle matches the exact latest `InductionMotor3DViewer.jsx`. Keep `EXPO_PUBLIC_ALLOW_INSECURE_HTTP` opt-in strictly scoped to loopback/RFC1918 hostnames with explicit unit tests. Handle `onHttpError` defensively (ignore non-main-frame / favicon errors) while keeping real GLB/document load errors visible with Retry.
- **Designer:** On Android 3D/AR, eliminate false red error cards over rendered models, show a clean loading pill when switching machines, and show a clear amber offline banner when GLBs cannot load in Airplane Mode.
- **DX lead:** Every error message tells the technician/developer what broke and how to fix it (e.g., "Offline — 3D models require a connection to the backend asset server"). Document exact commands for restoring the test APK and running all 10 device checks.

### Steps (once approved)

1. **Repo hygiene (`main`):**
   - Edit `.gitignore` to add `*.apk` (and `*.aab`? Keep minimal: `*.apk` + `*.keystore` if absent). Actually add `*.apk` to `.gitignore` and verify `git ls-files "*.apk"` is empty.
   - If `d2a`: delete `refs/original/refs/heads/main`, run `git reflog expire --expire=now --all` and `git gc --prune=now`.
2. **Code fixes (`feat/indusxr-field-mobile`):**
   - `mobile/src/ui/viewer.tsx`:
     - In `handleWebError`: check `'statusCode' in event.nativeEvent`; ignore subresource errors whose URL is `/favicon.ico` or doesn't match the viewer document / `.glb` model URL (log warning only).
     - Restrict `originWhitelist` to `[backendOrigin]` (derived from `viewerUrl`) and add `onShouldStartLoadWithRequest` allowing only same-origin `http(s)` requests (`about:blank` permitted if needed).
     - Add `useEffect(() => { setReady(false); setError(null); }, [viewerUrl]);` (skip redundant firing on initial mount or keep clean).
   - `frontend/mobile-viewer/index.html`:
     - Add `<link rel="icon" href="data:," />` to eliminate automatic `/favicon.ico` 404 requests.
   - `mobile/src/config.ts` & `mobile/__tests__/env.test.ts`:
     - Add `isLocalOrLanHost(hostname)` allowing only `localhost`, `127.0.0.1`, `[::1]`, `10.x.x.x`, `172.16-31.x.x`, `192.168.x.x` (plus `.local`? Keep strictly IP/localhost/RFC1918 so public hosts can never match).
     - Enforce `allowInsecureHttp && isLocalOrLanHost(parsed.hostname)` for both `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SOCKET_URL`.
     - Add unit tests confirming public `http://api.example.com/api` throws even with `EXPO_PUBLIC_ALLOW_INSECURE_HTTP='true'`, while `http://10.151.192.46:5000/api` succeeds.
   - `mobile/app/(app)/ar/[machineId].tsx`:
     - When `offline === true`, show a clear offline state notice on the stage instead of spinning/failing blindly on the unreachable WebView (still showing cached machine metadata).
3. **Branch reconciliation & viewer rebuild:**
   - Merge `main` (`f7e897e`) into `feat/indusxr-field-mobile` (resolving `InductionMotor3DViewer.jsx` to keep `main`'s full 1,419-line viewer + `onReady`/`onError` callbacks, and reconciling `MaintenanceProcedurePage.jsx` + `IndusXRBootstrapper.cs`).
   - Run `npm --prefix frontend run build:mobile-viewer` and `npm --prefix frontend run build`.
4. **Verification & commit:**
   - Run `mobile` checks: `npm test -- --runInBand`, `npm run typecheck`, `npx expo-doctor`, `npm run export:check`.
   - Run `backend` safety harness: `node scripts/verify-backend-safety.mjs`.
   - Verify static mounts & no APK tracked (`git ls-files "*.apk"`).
   - Commit clean diff on `feat/indusxr-field-mobile` (or merge to `main` only if `d1b` chosen).
   - Update `REMAINING_WORK.md` to mark completed items done and list only true owner-only gates.
   - If `d4b`: write `mobile/eas.json` and `docs/DEPLOY_MOBILE_PROD.md`.

### Alternatives considered
- **Leaving `feat` on the old 965-line viewer:** Rejected — would regress labels, fault animations, step choreography, and connected industrial bay when merged.
- **Disabling `onHttpError` completely:** Rejected — would hide real 404/500 errors when loading `/mobile-viewer/` or `.glb` models.
- **Removing `EXPO_PUBLIC_ALLOW_INSECURE_HTTP` entirely:** Rejected — breaks your documented local LAN test APK workflow; scoping it to loopback/RFC1918 gives safety without losing LAN testing.

### Trade-offs
- Reconciling `main` into `feat` produces a larger merge commit on `feat/indusxr-field-mobile` (`main`'s 3D upgrades + `mobile` work) and requires rebuilding the viewer bundle once.
- Scoping `EXPO_PUBLIC_ALLOW_INSECURE_HTTP` to RFC1918/loopback blocks plain HTTP to custom public test domains (use HTTPS or ngrok/tunnel HTTPS instead).

### What can't be undone
- **If `d2a` is picked:** deleting `refs/original/refs/heads/main` and running `git gc --prune=now` permanently removes local git recovery of the pre-rewrite APK commits (`0337af2`). (`origin/main` is already clean at `f7e897e`.)
- **If `d1b` is picked:** merging `feat/indusxr-field-mobile` into `main` lands untested mobile changes on `main` before physical Android acceptance.
- All other edits are normal git-reversible file changes.

### What's still uncertain
- **Sandbox constraint:** Inside this Windows sandbox, `PBL-feat-indusxr-field-mobile` and `C:\ixm\m` have restricted PowerShell access (some git commands work, `Get-ChildItem`/`Test-Path` fail with `Access is denied`, and Git Bash msys2 hits `0xC0000022`). Any write/test/build command in the sibling worktree may require running unsandboxed with your approval, or operating on a branch inside `PBL`.
- **Owner-only unknowns (cannot be resolved by code):** named Android test device results (all 10 items), production HTTPS host/secrets, release keystore, and macOS/iPhone availability.

---

## Review record
- **Second-model autoplan read:** Not run — `gstack-autoplan` bash runner requires Git Bash msys2, which fails with `NtCreateDirectoryObject ... 0xC0000022` in the Windows sandbox. Proceeding directly to owner approval with full disclosure.
