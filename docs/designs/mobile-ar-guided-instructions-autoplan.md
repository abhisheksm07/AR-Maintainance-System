# IndusXR Field — Fullscreen AR Guided Instructions Autoplan

**Date:** 2026-12-27  
**Branch baseline:** `feat/indusxr-field-mobile` @ `9fe7109`  
**Scope checked:** All **10 machines**, **10 procedures (47 choreographed steps)**, and **50 troubleshoot guides (5 per machine)**

---

## ELI5

Right now, when a technician opens a problem or procedure on their phone, the 3D model sits at the top of a scrolling webpage-style screen and the instructions sit below it — so as soon as you scroll to read a step, the 3D model disappears. On top of that, none of the 50 problem cards have an **AR** or **Fullscreen** button, and the AR screen itself shows no instructions at all. This plan turns the AR screen into one clean **fullscreen AR Fix Cockpit**: the live camera + animated 3D machine fills the entire screen, and a slim, collapsible instruction bar floats at the bottom so you can read the exact step, see the animated tool/part move directly in AR, tap **Prev / Next**, and fix the machine without ever scrolling away from it.

---

## Before → after

| Screen / Flow | Before | After |
| --- | --- | --- |
| 50 Problem Cards (`Fixes` tab & Machine page) | No AR or fullscreen button; opens text modal only | Direct **`AR`** button on every card + **`Open AR Fix Mode`** inside the detail sheet |
| `ProcedureScreen` | Vertical webpage-style scroll (3D model scrolls away from text) | Adds **`Fullscreen AR`** button handing off the exact `procedureCode` + active `stepNumber` |
| `MachineARScreen` (`/ar/[machineId]`) | Bare floating 3D model over camera; zero instructions or steps | Fullscreen camera + 3D choreography + **collapsible floating bottom instruction HUD** (`Step N/M`, action text, LOTO badge, beat caption, `Prev`/`Next`, `Play`/`Pause`/`Replay`, `X-Ray`/`Explode`/`Labels`/`Scale ±`/`Reset`) |
| 17 guides whose `affectedComponentKey` isn't in a procedure step | Couldn't match a direct step | Problem/Fix mode highlights the **guide's own `affectedComponentKey`** directly and steps through its `quickChecks` + `immediateFixes`, with a 1-tap switch to the linked 3D procedure |
| Device with denied/no camera | Hard-blocked permission screen with no instructions | Adds **`Continue in Fullscreen 3D`** button (solid studio background + same floating instruction HUD) |

---

## Fleet Coverage Audit (Verified Against Seed Data)

- **10 / 10 machines** covered (`MACHINE-001` – `MACHINE-010`).
- **10 / 10 procedures** linked (`MISSING_PROC: 0`).
- **50 / 50 troubleshoot guides** (`5` per machine) — every single guide has `affectedComponentKey`, `quickChecks` / `immediateFixes`, `safetyWarning`, and `recommendedProcedureCode`.
- **17 / 50 guides** target a component that does **not** have a direct 1:1 `associatedComponentKey` match inside that machine's procedure (e.g., `GUIDE-PMP-OVERLOAD` → `PumpShaft`, `GUIDE-GBX-SEAL-LEAK` → `OilSeals`, `GUIDE-HYD-OVERHEAT` → `GearPump`, `GUIDE-VLV-STIFF-STEM` → `ValveStem`, `GUIDE-ALT-OVERHEAT` → `StatorWindings`, `GUIDE-TRB-OIL-COKE` → `CenterHousing`). Problem/Fix HUD mode handles all 17 cleanly by highlighting the guide's own component and walking through its own checks/fixes!

---

## Why it matters

A technician holding a wrench in front of a real pump or compressor cannot scroll back and forth between text and a 3D model. Keeping the instruction HUD compact, collapsible, and locked on screen over the live AR/3D model makes step-by-step guidance usable one-handed on a phone.

---

## What caused this work

User tested the mobile app on device and reported that:
1. Following the scrolling webpage layout prevents reading and applying fixes while viewing the 3D model.
2. Instructions should appear directly in AR mode.
3. Problems listed have no fullscreen or AR button (checked across all 10 machines and 50 problems).

---

## Big decisions

1. **D1 — Instruction HUD default inside AR mode**
   - **`d1a` (recommended):** Collapsible **translucent floating bottom card** over fullscreen camera + 3D model — compact by default (shows `STEP N/M`, target part, LOTO pill, 1–2 line active instruction, beat caption, `Prev`/`Next`, `Play/Pause/Replay`) with an **Expand (`Details`)** toggle for full bullets/PPE/tools and a **Hide** toggle for unobstructed view. Zero scrolling away from the 3D model.
   - `d1b`: Always-expanded tall bottom sheet covering ~45% of the screen.
   - `d1c`: Minimal single-line ticker caption only (full instructions only outside AR).

2. **D2 — When camera permission is denied / unavailable (or simulator)**
   - **`d2a` (recommended):** Offer **`Open Fullscreen 3D (No Camera)`** right on the AR screen so ALL floating instructions + 3D step animations still work fullscreen on any device (using `mode='3d'` instead of blocking).
   - `d2b`: Hard-block AR instructions unless rear camera permission is granted.

3. **D3 — Handling all 50 problems (including the 17 guides without exact component step match)**
   - **`d3a` (recommended):** Add **Problem/Fix mode** inside `MachineARScreen` (`?guideCode=...`) that highlights the guide's exact `affectedComponentKey`, auto-enables `X-Ray` for internal parts, walks through the guide's `quickChecks` + `immediateFixes` as numbered AR steps, **and** includes a 1-tap toggle to switch to the linked **3D Procedure steps** (`stepChoreography.js`).
   - `d3b`: Only open the linked procedure's 3D steps (less accurate for the 17 guides whose component isn't a procedure step).

4. **D4 — Where AR / Fullscreen launch buttons appear**
   - **`d4a` (recommended):** Add **`AR`** quick-launch pill on every `GuideCard` (`Fixes` tab + `MachineDetailScreen`), **`Open AR Fix Mode`** inside `GuideDetailSheet`, and **`Fullscreen AR`** on `ProcedureScreen` (passing exact `procedureCode` + active `stepNumber`). Also route `GuideDetailSheet`'s primary button straight to AR Fix Mode when tapped.
   - `d4b`: Keep buttons only inside `GuideDetailSheet` (one extra tap per problem).

**Bigger outcome (recommended off):** Voice/TTS read-aloud of the active AR step + hands-free Next/Prev voice commands for gloved technicians. Useful v2 enhancement, out of scope for this pass.

---

## Implementation plan

### Single-pass reviews
- **CEO:** Fixes the exact field usability complaint across all 10 machines & 50 problems with zero backend changes and zero duplicated 3D code.
- **Engineer:** Reuses existing `mobile/app/(app)/ar/[machineId].tsx`, `mobile/src/ui/viewer.tsx`, and the already-built `frontend/public/mobile-viewer/assets/index-BsJsncOc.js` (no backend API changes needed — `maintenanceApi.assists` & `maintenanceApi.getProcedure` already exist!). Handles route params (`machineId`, `guideCode`, `procedureCode`, `part`, `step`, `fallback3d`). Properly handles offline cache fallback, camera-denied `3D` fallback, and all 17 non-matching guide components.
- **Designer:** Dark translucent pill/card styling (`rgba(17, 16, 14, 0.84)`) with crisp `#ff5a1f` active accent, `#ef4444` `LOTO` badge, high-contrast white text readable over a bright factory camera feed, safe-area padding top & bottom, and 1-tap Collapse / Expand / Compact modes.
- **DX lead:** Every route link uses a single small typed helper (`buildArHref`) so `Fixes`, `MachineDetail`, `GuideDetailSheet`, and `ProcedureScreen` never drift on query param names.

### Files to change (small, focused diff — 5 files)
1. `mobile/src/viewer.ts` — add small `buildArRouteParams(...)` helper for consistent AR navigation (`machineId`, `guideCode`, `procedureCode`, `part`, `step`).
2. `mobile/src/ui/domain.tsx` — add compact **`AR`** button on `GuideCard` (optional `onOpenAR` prop) and **`Open AR Fix Mode`** button on `GuideDetailSheet` (optional `onOpenAR` prop).
3. `mobile/app/(app)/(tabs)/fixes.tsx` & `mobile/app/(app)/machines/[machineId].tsx` — wire `onOpenAR` on every `GuideCard` and `GuideDetailSheet` (all 50 problems across all 10 machines).
4. `mobile/app/(app)/procedures/[procedureCode].tsx` — add **`Fullscreen AR`** button right on the 3D stage header passing `procedureCode` + current `stepNumber`.
5. `mobile/app/(app)/ar/[machineId].tsx` — upgrade into the **Fullscreen AR Fix Cockpit**:
   - Loads `guide` (when `guideCode` param set) and/or `procedure` (when `procedureCode` param set) with offline cache fallback.
   - Mode toggle pill (`Fix Steps` ↔ `3D Proc`) when both guide and procedure exist.
   - Floating collapsible instruction HUD (`compact` / `expanded` / `hidden`), live `choreoBeat` caption + progress bar, `Play`/`Pause`/`Replay`/`Speed`, `Prev`/`Next`, `LOTO` badge, PPE/Tools in expanded view, and `X-Ray` / `Explode` / `Labels` / `Spin` / `Scale ±` / `Reset`.
   - `Open Fullscreen 3D (No Camera)` button on the permission screen so camera-less devices still get fullscreen guided instructions.
6. `mobile/__tests__/components.test.tsx` — add unit tests for:
   - `GuideCard` AR button firing with guide data.
   - `MachineARScreen` rendering floating **Fix Mode** instructions for a guide (including a non-matching component like `PumpShaft`).
   - `MachineARScreen` rendering **Procedure 3D step** instructions + `Prev`/`Next` + HUD collapse/expand.
   - Camera-denied fallback opening **Fullscreen 3D** mode with instructions visible.

### Alternatives considered
- **Putting a sticky 3D viewer on `ProcedureScreen` only:** Rejected — user specifically asked for instructions inside **AR mode** (camera overlay + fullscreen) and buttons on every listed problem.
- **Building a second AR route (`/ar-fix/[guideCode]`):** Rejected — splits ownership and duplicates camera/permission/WebView lifecycle code. One unified `ar/[machineId]` screen is cleaner and smaller.

### Trade-offs
- Bottom HUD slightly overlaps the lower edge of the camera frame in `compact` mode (solved by the 1-tap `Hide` / `Expand` chip).
- Loading `assists` / `procedure` in AR makes 1 extra GET request (already cached/fast on LAN, gracefully falls back to offline cache).

### What can't be undone
- **Nothing:** All edits are purely client-side React Native UI/navigation on `feat/indusxr-field-mobile` with zero backend, database, or destructive changes.

### What's still uncertain
- Visual contrast/ergonomics over a real bright factory floor camera feed should be sanity-checked on your Android phone after implementation.

---

## Review record
- **Second-model autoplan read:** Not run (Windows sandbox blocks Git Bash `msys-2.0.dll` with `0xC0000022`). Proceeding directly to owner approval with full disclosure.
