# Dynamic CAD-Node Anchoring, Aligned Piping & 3-Beat Contact Animations — Autoplan

**Date:** 2026-12-29  
**Target files (4):**
1. [InductionMotor3DViewer.jsx](../../frontend/src/components/InductionMotor3DViewer.jsx)
2. [industrialEnvironment.js](../../frontend/src/data/industrialEnvironment.js)
3. [xrActionProps.js](../../frontend/src/data/xrActionProps.js)
4. [stepChoreography.js](../../frontend/src/data/stepChoreography.js)

**Compatibility:** All 10 machines (`MACHINE-001`..`MACHINE-010`) + Unity `step_choreography.json` schema (`target` preserved; optional `nodeMatch` is safely ignored by `JsonUtility`).

---

## ELI5

Right now, pipes, power cables, and animated repair tools float or clip because they use guessed hardcoded XYZ coordinates instead of reading where each flange, bolt, shaft, or terminal block actually sits inside the loaded `.glb` model. This plan adds one shared **`resolveNodeAnchor(...)`** helper that measures every target CAD mesh's exact world-space box, outward face normal, and flange surface point. Pipes and power cables start flush at those real faces with bolted collars and route cleanly into floor/rear headers; tools (multimeter with flexible red/black leads, pressure gauge with brass hex fitting, torque wrench, seal swap kit with green seating ghost) physically engage the exact target node; and the step callout card shifts outward so it never covers the tool or flange you're looking at.

---

## Before → after

| Area | Before | After |
| --- | --- | --- |
| Environment mounting | Hardcoded XYZ arrays built before GLB loads | Split into instant bay shell + `envRig.attachToAssembly(assemblyGroup, machineBox)` called right after GLB grounding & `updateMatrixWorld(true)` |
| Power cables (`001–004, 006–007, 009`) | Hardcoded `entryX/Y/Z` | Anchored directly into `'cable gland'` (fallback `'terminal box'`) |
| `MACHINE-001` coupled pulley | Hardcoded `(1.62, floorY+0.68, 0)` | Aligned strictly to `'motor shaft'` world `Y`, `Z`, and `+X` face (`box.max.x`), stand grounded to `floorY` |
| `MACHINE-002` pump pipes | Hardcoded; clips baseplate & ends mid-air | `suctionCurve` starts at `'suction flange'` `surfacePoint` + bolted collar → floor header/saddle at `floorY`; `dischargeCurve` starts at `'discharge flange'` + collar → overhead rear header (`z = -2.62`) |
| `MACHINE-005` PHE 4 ports | Hardcoded 2 pipes stopping short | All 4 DN100 ports (`hot/cold water inlet/outlet`) anchored from `surfacePoint` + outward normal + bolted collars → rear/floor headers on stanchions grounded to `floorY` |
| Machines `003, 004, 006–010` | Unchecked fixed offsets | Enforces `machineBox` horizontal clearance (`margin = 0.35`) and snaps all floor props/stands/bollards to `y = floorY` via `Box3.min.y` |
| `xrActionProps.js` tools | Floating `anchorPos` + fixed offsets | Full `anchorInfo` (`{ center, size, box, normal, surfacePoint }`) + `machineBox` passed into every prop & arrow: dynamic **red/black leads** on Multimeter touching `Terminal block` (`415 V AC → 0.0 V AC`), flush brass-collar `PressureGauge` (`6.5 → 0.0` / `0.0 → 4.2 bar`), socket-seated `TorqueWrench` (CCW/CW + green click ring), `SealSwapKit` with pulsing **green seating ghost**, `BreakerUnit`/`LotoPadlock` cleared outside `machineBox`, normal-aligned `GuideArrow3D` |
| Step callout card | Projects raw mesh center (covers active tool/flange) | Projects `surfacePoint + 0.12 * normal + 0.10 * Y` |

---

## Why it matters

- Eliminates every visual disconnect reported from the screenshots (floating pipes, baseplate clipping, floating gauges/multimeters, overlapping callout cards).
- Reuses the **already-verified exact CAD mesh names** inside every `.glb` (`Cable gland`, `Motor shaft`, `Terminal block`, `Suction flange`, `Discharge flange`, `Hot/Cold water inlet/outlet (DN100)`, `End shield bolt`).
- Zero GPU memory leaks (reuses pre-allocated cylinder lead segments instead of allocating new `TubeGeometry` every frame).

---

## What caused this work

User submitted a detailed 4-file engineering fix specification covering `resolveNodeAnchor`, deferred `attachToAssembly`, flange-anchored piping, contact-based 3-beat animations, and callout overlap offset, requesting `/gstack-autoplan`.

---

## Big decisions

1. **D1 — Dynamic multimeter lead geometry (zero per-frame GPU allocation)**
   - **`d1a` (recommended):** Build each red & black lead from **6 pre-allocated pooled cylinder segments** positioned along a quadratic Bézier curve between meter socket and moving probe tip — thick, visible in WebGL on Windows/Android (unlike 1px `THREE.Line`), and zero allocations per frame.
   - `d1b`: Use `THREE.Line` with updated `BufferAttribute` (simpler, but renders as razor-thin `1 px` lines on Windows ANGLE/WebGL).

2. **D2 — `MACHINE-001` `BreakerUnit` placement when `Bay` is visible**
   - **`d2a` (recommended):** When `showEnvironment` is active (bay visible), place `BreakerUnit` cleanly beside the left MCC cabinet zone (guaranteed outside `machineBox + 0.30`); when `Bay` is off or in Camera AR, place it outside `machineBox.min.x - 0.55` aligned to `anchorInfo.surfacePoint.y`.
   - `d2b`: Always anchor `BreakerUnit` strictly along `anchorInfo.normal` relative to `machineBox`.

3. **D3 — Post-edit verification**
   - **`d3a` (recommended):** Run `npm --prefix frontend run build`, `node scripts/validate-all-machines.mjs`, and a Node geometry/export check confirming all `resolveNodeAnchor` lookups + `stepChoreography.js` `nodeMatch` strings match actual `.glb` mesh names (`0` misses across all 10 machines).
   - `d3b`: Build only (skip `nodeMatch` audit).

**Bigger outcome (recommended off):** Optional automated headless Playwright WebGL screenshot script capturing `MACHINE-001`, `002`, `005`, `004`, and `008` for instant visual regression checks after every environment change.

---

## Implementation plan

1. **`frontend/src/data/stepChoreography.js`:**
   - Add optional `nodeMatch` strings to key beats (preserving every existing `target` untouched for Unity compatibility!):
     - `MACHINE-001`: `nodeMatch: 'terminal block'` (S1 Multimeter), `nodeMatch: 'end shield bolt'` (S3 TorqueWrench), `nodeMatch: 'terminal box lid'` (S1 lift lid already via `meshMoves`).
     - `MACHINE-002`: `nodeMatch: 'suction flange'` (S1 Breaker/S2 AirNozzle), `nodeMatch: 'discharge flange'` (S1/S7 PressureGauge), `nodeMatch: 'mechanical seal'` (S5 SealSwapKit).
     - `MACHINE-005`: `nodeMatch: 'hot water inlet'` (S1 PressureGauge), `nodeMatch: 'flange gasket'` (S4 SealSwapKit).
     - `MACHINE-004` / `MACHINE-008`: `nodeMatch: 'cover bolt'` / `'gland nut'` (TorqueWrench).
2. **`frontend/src/components/InductionMotor3DViewer.jsx`:**
   - Add `resolveNodeAnchor(rootGroup, matchOrKey, meshesByKey, machineBox)` returning `{ center, size, box, normal, surfacePoint }` with exact space/underscore normalization (`replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()`).
   - Call `envRig.attachToAssembly(assemblyGroup, machineBox)` right after `assemblyGroup.position.y += -0.94 - minY; assemblyGroup.updateMatrixWorld(true);` (storing rest-state `machineBox`).
   - Pass full `anchorInfo` + `{ machineBox, showEnvironment: renderEnv }` into `pObj.update(...)` and `aObj.update(...)` (keeping backward compatibility for props ignoring extra args).
   - Update `calloutRef` projection to project `anchorInfo.surfacePoint + 0.12 * normal + 0.10 * Y` (fallback to center when unavailable).
3. **`frontend/src/data/industrialEnvironment.js`:**
   - Split into instant `buildBayShell` + deferred `attachToAssembly(assemblyGroup, machineBox)` (disposing/replacing any previous dynamic attachment cleanly if recalled).
   - Reuse the same `resolveNodeAnchor` normalization logic inside `industrialEnvironment.js` (import helper from a clean shared path or pass `resolveAnchor` callback from `InductionMotor3DViewer.jsx` — passing `resolveAnchor` avoids duplicating the function!).
   - Power cable anchors directly into `'cable gland'` (fallback `'terminal box'`).
   - `MACHINE-001` pulley & load shaft aligned to `'motor shaft'` world `Y`, `Z`, and `+X` end face (`box.max.x`), stand grounded to `floorY`.
   - `MACHINE-002` suction flange → floor header/saddle at `floorY` (bolted collar); discharge flange → overhead rear header at `z = -2.62` (bolted collar).
   - `MACHINE-005` all 4 DN100 ports (`hot/cold water inlet/outlet`) → bolted collars + rear/floor headers supported by vertical stanchions grounded to `floorY`.
   - Machines `003, 004, 006–010`: push coupled props outside `machineBox` (`margin = 0.35`) if overlapping and snap every floor prop/stand/bollard cleanly to `y = floorY` using `Box3.min.y`.
4. **`frontend/src/data/xrActionProps.js`:**
   - Normalize incoming 3rd argument (`toAnchorInfo(arg)` accepts either `{ center, size, box, normal, surfacePoint }` or legacy `THREE.Vector3`) so nothing crashes if called with legacy signatures.
   - Refactor `createMultimeter` (body offset + 2× 6-segment curved dynamic red/black leads whose metallic tips touch `anchorInfo.center` during `0.25–0.90` + `415 V AC` → `0.0 V AC` LCD switch), `createPressureGauge` (stem flush at `surfacePoint` along `normal` + brass hex collar + `6.5 → 0.0` / `0.0 → 4.2 bar` dial sweep), `createTorqueWrench` (socket seated at `surfacePoint`, handle perpendicular to `normal`, CCW/CW ratchet + green ring pulse), `createSealSwapKit` (old ring slides out `0.0–0.4`, pulsing translucent green seating ghost `0.35–0.85`, fresh seal slides flush `0.5–1.0`), `createBreakerUnit` & `createLotoPadlock` (cleared cleanly outside `machineBox`), and `createGuideArrow3D` (aligned to `anchorInfo.normal` just outside `surfacePoint`).
5. **Verify:** Build `frontend`, run `node scripts/validate-all-machines.mjs`, verify every `nodeMatch` string matches ≥ 1 real `.glb` mesh node, and report exact status for `MACHINE-001`, `002`, `005`, `004`, `008`.

### Alternatives considered
- **Duplicating `resolveNodeAnchor` inside `industrialEnvironment.js`:** Rejected — passing it as a parameter from `InductionMotor3DViewer.jsx` keeps one single source of truth.
- **Per-frame `TubeGeometry` rebuild for multimeter leads:** Rejected — leaks GPU buffers rapidly unless manually disposed every frame.

### Trade-offs
- Slightly richer procedural geometry (bolted flange collars, vertical stanchions, 12 pooled lead segments) — negligible draw-call cost and zero external downloads.
- Visual pixel inspection inside a live browser still needs the user's hard-refresh (`Ctrl+Shift+R`) since sandboxed headless browser screenshots aren't available here.

### What can't be undone
- **Nothing:** Clean, fully git-reversible edits across 4 frontend files; zero `.glb` or backend changes.

### What's still uncertain
- Fine visual tweaking of `MACHINE-002`/`MACHINE-005` header drop clearance and multimeter side offset may be adjusted after your browser check (`Ctrl+Shift+R`).

---

## Review record
- **Second-model autoplan read:** Not run (Windows sandbox blocks Git Bash `msys-2.0.dll` with `0xC0000022`). Proceeding directly to owner approval with full disclosure.
