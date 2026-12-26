# Engineering Review: Unity Digital Twin Launch & Live Backend Pipeline

**Target:** `frontend/src/pages/MachineDetailsPage.jsx`, `backend/src/routes/unityRoutes.js`, `unity-client/AR Maintainance System/Assets/Scripts/**`
**Status:** Plan only — no implementation edits made yet.

## 0. Scope Challenge
The user wants clicking **`Launch Unity digital twin`** (and `AR` / `VR`) in the browser to **actually connect and launch/switch the Unity client**, with **every feature wired live** between the backend and Unity **Play Mode** (10 machines, real benchmark/dataset telemetry, 50 troubleshoot guides, safety-gated step completion, fault clearing, and audit sync).

**Key architectural insight (boring tech, works immediately in Unity Editor Play Mode):**
- Browsers **cannot** directly press Play inside an open Unity Editor without a custom local protocol handler or built `.exe`.
- The cleanest two-tier handoff:
  1. **Live Play-Mode Bridge (zero build needed):** Unity Editor Play Mode polls `GET /api/unity/latest-session` (lightweight ETag/timestamp check every `1.5s`). The instant you click **`Launch Unity digital twin`** (or `AR` / `VR`) on **any** machine in the browser, `unityRoutes.js` updates `latestLaunchSession` (with monotonic `issuedAt`), broadcasts `unity:launch` over Socket.IO, and **Unity Play Mode immediately hot-switches** to that machine, procedure, mode, active faults, dataset provenance, and step 1!
  2. **Windows `indusxr://` Protocol Installer (optional standalone `.exe` launch):** add `scripts/register-unity-protocol.ps1` (user-scope `HKCU\Software\Classes\indusxr` — no admin needed!) so clicking `Open Unity app` launches a compiled `IndusXR.exe` directly when built.
  3. **Browser UX fix:** clicking `Launch Unity digital twin` scrolls smoothly to / shows an inline status modal right next to the button showing **exact connection state** (*"Sent to Unity Play Mode — press Play in Unity if not running"* + **Copy Token** + **Open `indusxr://` App** + **Unity Scene Setup instructions**).

## 1. Verified Findings (100% Proven from Current Code)

- `[CRITICAL] (confidence: 10/10)` `frontend/src/pages/MachineDetailsPage.jsx:104-119,217-242` — **Button silently renders banner above the scroll fold & requires login with no inline guidance.**
  - `handleLaunchUnity` calls `POST /api/unity/launch-token` (`requireAuth`) and sets `unityLaunchInfo`, which renders above `.details-grid` — completely invisible in the user's screenshot when scrolled down to the buttons!
- `[CRITICAL] (confidence: 10/10)` `backend/src/routes/unityRoutes.js:154-190` vs `IndusXRBootstrapper.cs:90-115` — **Web portal launch token & Unity auto-connect are disconnected.**
  - `POST /api/unity/launch-token` sets in-memory `latestLaunchSession`, exposed at `GET /api/unity/latest-session`, **but** `IndusXRBootstrapper.cs` calls `GET /api/unity/latest-dev-session` (queries MongoDB `MaintenanceHistory` by `createdAt: -1`, so opening any Web procedure hijacks Unity!).
  - Unity never polls for a newer `issuedAt`, so clicking `Launch Unity digital twin` while Play Mode is already running does nothing.
- `[CRITICAL] (confidence: 10/10)` `unity-client/.../IndusXRBootstrapper.cs:41,151,256-277` — **Step completions never update `_completedStepNumbers` or hydrate from DB.**
  - `PostStepProgress` never calls `_completedStepNumbers.Add(stepNumber)`, never re-renders the roadmap after completing the final step, never reads `session.completedSteps` on bootstrap, and leaves `_isCompleted` unused.
- `[CRITICAL] (confidence: 10/10)` `unity-client/.../LiveTelemetrySync.cs:22-55` — **Duplicate `PollTelemetryLoop()` coroutine & missing dataset provenance.**
  - `Start()` launches `PollTelemetryLoop()` without assigning `_pollRoutine`, so calling `StartSync()` spawns a **second concurrent infinite poll loop**.
  - `TelemetryModels.cs` drops `source`, `datasetRef`, and `datasetInfo` (`REAL_DATASET` / `BENCHMARK_TRACE`).
- `[CRITICAL] (confidence: 10/10)` `backend/src/routes/unityRoutes.js:112-152` — **Safety-gate lock bypassed on `/api/unity/progress`.**
  - Unlike `PATCH /api/maintenance/sessions/:id/step` (which blocks unverified prior safety-critical steps with `403`), `/api/unity/progress` accepts any step unconditionally and never resolves open `FaultRecord`s or resets simulation scenario on completion.
- `[CRITICAL] (confidence: 10/10)` `unity-client/.../IndusXRBootstrapper.cs:158-175` — **Unity only has 4 primitive prefabs (`MACHINE-001..004`), missing `MACHINE-005..010` and `TroubleshootGuide`s.**
  - Opening `MACHINE-005..010` in Unity cannot activate the right twin because only 4 entries exist in `machineTwins`.
  - `BootstrapResponse` does not include `troubleshootGuides` (the 50 real problem & fix guides) or `datasetInfo`.

## 2. Proposed End-to-End Architecture

```text
[React: MachineDetailsPage]
   │ Click "Launch Unity Digital Twin" (or AR / VR)
   ▼
[POST /api/unity/launch-token] ──► creates session, saves latestLaunchSession (monotonic seq),
   │                               emits Socket.IO `unity:launch`
   ├──► Browser opens inline Launch Drawer right at the button:
   │      • Live status: "Waiting for Unity Play Mode…" → flips GREEN on Unity heartbeat!
   │      • Attempt `indusxr://` launch (optional built .exe)
   │      • One-click Copy Token & "Open Unity Scene" guide
   │
[Unity Editor Play Mode: IndusXRBootstrapper]
   ├──► Polls `GET /api/unity/latest-session` every 1.5s (tracks last `seq`)
   ├──► Sends `POST /api/unity/heartbeat` (sessionId, machineId, mode, fps)
   │      └─► Web button badge instantly shows "CONNECTED IN UNITY PLAY MODE"
   ├──► Calls `GET /api/unity/bootstrap` (hydrated with machine, procedure,
   │      openFaults, session.completedSteps, troubleshootGuides[], datasetInfo)
   ├──► LiveTelemetrySync (single guarded coroutine) polls `/api/telemetry/:id`
   │      └─► Updates live RPM spin, fault glow, dataset badge (`BENCHMARK_TRACE`/`REAL_DATASET`)
   ├──► Step completion calls `POST /api/unity/progress` (safety-gate enforced!)
   │      └─► Updates `_completedStepNumbers`, roadmap, faults cleared, `maintenance:progress` emitted
   └──► Optional Unity-side scenario buttons (Normal / Overheat / Bearing Wear / Overload)
          call `POST /api/telemetry/:id/simulate` right from Play Mode!
```

## 3. Feature Parity in Unity Play Mode (What Users Will See)
1. **Hot-switch from browser to Unity Play Mode** — click `Launch Unity digital twin` / `AR` / `VR` on **any** of `MACHINE-001..010` and Unity switches live within ~1.5 s.
2. **Real 2-way connection status** — browser shows green **`Unity Connected (Play Mode)`** badge via `/api/unity/heartbeat`.
3. **Full procedure roadmap + completed checkmarks** hydrated from MongoDB (`_completedStepNumbers` synced on bootstrap AND on every completion!).
4. **Live `BENCHMARK_TRACE` / `REAL_DATASET` telemetry** — single polling loop displaying exact dataset source name, temp, vibration, RPM, torque, and live fault banners.
5. **Interactive troubleshooting guides panel** — displays the machine's 5 real `TroubleshootGuide`s (symptoms, quick checks, immediate fixes, PPE) right inside Unity HUD!
6. **Live fault-simulation toolbar** inside Unity HUD (`Normal` / `Overheat` / `Bearing` / `Overload`) synced back to MongoDB & React `/monitoring/:id`!
7. **Safety-gate enforcement** on `/api/unity/progress` (returns `403 Safety Lock`, Unity displays clear red warning instead of advancing).
8. **Fallback procedural/placeholder visual indicator for `MACHINE-005..010`** until real GLB/FBX assets are imported via `UnityGLTF` / Blender FBX in Unity Editor (no crash or blank scene!).

## 4. Files to Edit / Add
- **Backend:** `backend/src/routes/unityRoutes.js` (monotonic `launchSeq`, `POST /api/unity/heartbeat`, `GET /api/unity/status`, hydrate `troubleshootGuides` & `datasetInfo` in `/bootstrap`, enforce sequential safety gate + resolve faults/reset scenario on completion in `/progress`).
- **Frontend:** `frontend/src/pages/MachineDetailsPage.jsx` (inline Launch Panel anchored right below buttons, live Unity connection polling/socket status, clear sign-in prompt if logged out, auto-scroll into view).
- **Unity C#:**
  - `Assets/Scripts/Core/BackendModels.cs` (add `TroubleshootGuideDto`, `DatasetInfoDto`, `SessionDto.completedSteps`, `LatestSessionResponse.launchSeq`).
  - `Assets/Scripts/Core/TelemetryModels.cs` (add `source`, `datasetRef`, `datasetInfo` + `completedSteps`).
  - `Assets/Scripts/Core/IndusXRBootstrapper.cs` (poll `latest-session` by `launchSeq` for live hot-switch, send heartbeat, hydrate `_completedStepNumbers`, fix `PostStepProgress` state update, expose `SetScenario(name)` & `CycleGuide()`, handle `MACHINE-005..010` gracefully).
  - `Assets/Scripts/Core/LiveTelemetrySync.cs` (fix duplicate coroutine bug, pass `source` & `datasetRef` to HUD).
  - `Assets/Scripts/UI/MaintenanceHUDController.cs` (display dataset provenance badge, completed count, safety-gate error banner, active troubleshoot guide summary).
- **Windows optional launcher:** `scripts/register-unity-protocol.ps1` (registers `HKCU\Software\Classes\indusxr` for built `.exe` launches; zero admin required).

## 5. Failure Modes & Security Guards
- **Stale `latestLaunchSession` across backend restart:** `launchSeq` starts from `Date.now()` so restarting Express always triggers a clean Unity reconnect rather than colliding on `seq = 1`.
- **Unauthenticated `latest-session` exposure:** scoped strictly to local/dev single-plant usage (same pattern already present in `unityRoutes.js`); document clearly to gate with dev flag or API key in production.
- **Unity safety-gate bypass:** enforced server-side in `/api/unity/progress` (matching `maintenanceRoutes.js`) — returning HTTP `403` and blocking step advance in Unity HUD.
- **Unity compile safety:** avoid adding external C# packages (use built-in `UnityWebRequest`, `Newtonsoft.Json` already in `Packages/manifest.json`, and `UnityEngine.UI.Text` already wired in the scene).

## 6. Decisions Before Building
- **D1 — Play-Mode connection & hot-switch:**
  - `D1a` *(recommended)*: Live `latest-session` polling (`launchSeq`) + `/api/unity/heartbeat` so clicking **`Launch Unity digital twin`** in the browser **immediately switches Unity Play Mode** and shows a green **`Connected`** badge in the browser — plus `scripts/register-unity-protocol.ps1` for optional standalone `.exe` launch.
  - `D1b`: Token copy-paste only (manual).
- **D2 — Safety gate & audit parity on `/api/unity/progress`:**
  - `D2a` *(recommended)*: Enforce exact same sequential LOTO safety lock (`403`) + auto-resolve open faults + reset scenario to `NORMAL` when Unity completes the last step.
  - `D2b`: Keep `/api/unity/progress` permissive.
- **D3 — New Unity HUD features (`TroubleshootGuide`s + `datasetInfo` + scenario triggers):**
  - `D3a` *(recommended)*: Wire **all 3** into Unity's existing `BackendModels` / `IndusXRBootstrapper` / `MaintenanceHUDController` with zero breaking prefab changes.
  - `D3b`: Wire only launch + telemetry + step sync first.
