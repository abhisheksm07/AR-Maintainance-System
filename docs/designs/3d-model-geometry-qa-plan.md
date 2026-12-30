# Automated 3D Attachment, Rotation Axis, and Exploded-View Collision Fix (All 10 Machines)

## ELI5
Right now, each of the 10 machines in IndusXR has extra bay props (like pipes, hoses, pulleys, conveyor belts, and the planetary gearbox's output drum) placed by hand with guessed coordinates. Because those coordinates don't come from the real 3D model's bounding box, parts float in mid-air with visible gaps (like `MACHINE-007`'s drum) or spin around the wrong axis (like the drum spinning sideways like a turntable). On top of that, the exploded views were checked only by average distance between part centers, so giant parts can smash right through each other and still get a "PASS" report. This plan replaces guessed attachment math with real GLB anchor-based mounting, checks every rotating prop's spin axis against its actual cylinder/shaft axis, upgrades the validator to catch real 3D bounding-box collisions in exploded views, and visually inspects every machine in the browser.

## Before → after
- **Before:**
  - `industrialEnvironment.js` mounts all coupled bay equipment (`drum`, `pulley`, `loadShaft`, `pipeL/R`, `conveyor`, `hoseCurve`, `arm`, `engine`, `stack`, `powerFeed`) with hardcoded magic numbers (`floorY + 0.72`, `z = 1.65`, etc.), causing floating gaps and misalignments across machines.
  - Rotating props use ad-hoc Euler increments (`rp.rotation.z` on an `x = Math.PI/2` cylinder for `MACHINE-007`, already patched locally, vs `rp.rotation.x` elsewhere).
  - `scripts/validate-all-machines.mjs` only checks if average centroid-to-centroid distance increases in exploded view (`avgE > avgA`). It does **not** detect 3D AABB (`Box3`) intersections between exploded parts, so colliding components still pass.
  - No automated visual screenshot verification exists for assembled/side/exploded/X-ray views across all 10 machines.
- **After:**
  - Coupled equipment in `industrialEnvironment.js` attaches to **real world-space anchor points** computed from the loaded, normalized GLB's `Box3` (output shaft tip, flange centers, casing top/side, baseplate bottom). Zero floating drums or disconnected pipes.
  - Every rotating prop and internal GLB `spinPivot` is rotated around its **true local axis** (via explicit parent pivot groups or `rotateOnAxis`, never fragile mixed Euler increments).
  - `scripts/validate-all-machines.mjs` computes **real per-component-group world AABBs** (both assembled and exploded) and fails on any exploded-view bounding-box overlap above a small tolerance, plus checks every rotating prop's axis alignment.
  - Every machine's `explodeVectors` in `machine3DConfig.js` that fails the collision check is re-tuned (or generated cleanly along its shaft/radial axes with guaranteed clearance).
  - All 10 machines are visually verified in assembled (3/4 + side profile) and exploded views.

## Why it matters
This is a 3D digital-twin / XR maintenance app. If a gearbox drum floats off its shaft, spins sideways, or explodes into a colliding pile of metal, technicians and reviewers immediately lose trust in the entire fleet—even if the underlying CAD models are accurate.

## What caused this work
1. User noticed `MACHINE-007`'s coupled output drum spinning horizontally (fixed in `industrialEnvironment.js` line 439 by changing `rp.rotation.z` → `rp.rotation.y`).
2. User uploaded a side-view screenshot of `MACHINE-007` showing the drum **floating with a visible gap** off the end of the output shaft.
3. User reported similar alignment/rotation mistakes across other machines and colliding components in exploded views, and asked to find the best 3D-modeling skills from the internet and plan the fix with `/gstack-autoplan`.

## Big decisions

1. **Which 3D agent skills to use / install (recommended: keep existing 18 `threejs-*` skills + optionally install `open-3d-skills` and `blender-skills`):**
   - **Already installed in workspace (`.agents/skills/`):** All **18 `threejs-*` skills** (`threejs-fundamentals`, `threejs-animation`, `threejs-asset-pipeline`, `threejs-geometry`, `threejs-loaders`, `threejs-materials`, `threejs-physics`, `threejs-performance`, `threejs-interaction`, `threejs-labels`, `threejs-lighting`, `threejs-textures`, etc.). Note: `CloudAI-X/threejs-skills` is essentially what you already have locally.
   - **Best external skills found on the internet:**
     1. **`Moh4696/open-3d-skills`** (GitHub) — Strong match for **coordinated exploded mechanical views** and **automated headless-browser visual QA** of 3D scenes.
     2. **`blender-skills` collections** (GitHub) — Best if you want headless `bpy` scripts for mesh/topology checks, pivot recentering, and studio turntable renders on the `.glb` source files.
     3. **`viettranx/3dviz-pro-max`** (GitHub) — Large recipe catalog for interactive Three.js/Blender scenes (more useful for new creative builds than fixing existing CAD alignments).
   - **Note on `npx skills`:** The sandbox/npm registry returned `403 Forbidden` for `registry.npmjs.org/skills`, so any new skill we want to add should be cloned directly from GitHub into `.agents/skills/` (only if you approve).
   - **Pick:** Do the actual fix using our **already-installed `threejs-*` skills + Three.js `Box3` geometry math**. Optionally clone `Moh4696/open-3d-skills` for exploded-view QA patterns (choice `d1a` vs `d1b`).

2. **How coupled bay props attach to machines (`d2`):**
   - **Option A (Recommended):** Pass the loaded normalized GLB's `componentBounds` / `overallBounds` (`Box3` per `componentKey` and overall min/max) from `InductionMotor3DViewer.jsx` into `createIndustrialEnvironment(machineId, floorY, bounds)` so drums, pulleys, shafts, torque arms, and pipes snap directly onto the real shaft tips and flange faces with zero gap.
   - **Option B:** Keep hardcoded coordinates and manually tweak numbers for each of the 10 machines. (Rejected: breaks whenever a GLB is updated or re-normalized.)

3. **How rotating props spin (`d3`):**
   - **Option A (Recommended):** Wrap each oriented rotating prop (`drum`, `pulley`, etc.) in a spin pivot `THREE.Group` whose child holds the static orientation (`rotation.x = Math.PI / 2` or `rotation.z = Math.PI / 2`), and store `{ pivot, axis }` explicitly in `rotatingProps` (e.g., `axis: 'z'` for `MACHINE-007`, `axis: 'x'` for `MACHINE-001`). Eliminates Euler-order gimbal bugs permanently.
   - **Option B:** Keep mutating raw mesh Euler angles (`rp.rotation.y` / `rp.rotation.x`). (Rejected: fragile if any prop orientation is changed later.)

4. **How exploded-view collisions are fixed and prevented (`d4`):**
   - **Option A (Recommended):** Upgrade `scripts/validate-all-machines.mjs` to compute **real world-space `Box3` bounding boxes** for every component group (at both `explode = 0` and `explode = 1`, using the same normalization scale as `InductionMotor3DViewer.jsx`), print every colliding pair with overlap volume/dimensions, and retune `explodeVectors` in `machine3DConfig.js` until all 10 machines have **0 unintended AABB overlaps** (with a small seam tolerance, e.g., `<= 0.02 m`).
   - **Option B:** Replace manual `explodeVectors` with a fully automatic radial explosion algorithm. (Rejected: mechanical assemblies look much better when exploded along their real disassembly axis—shafts, covers, seals, gears—than blown apart radially like a grenade.)

5. **Bigger outcome (recommended off):** Add a headless Playwright screenshot harness (`scripts/capture-3d-qa.mjs`) that renders all 10 machines in 4 views (3/4, side, exploded, X-ray) into `docs/qa/` on every validation run so visual regressions are caught before commit.

## Implementation plan
Replace hardcoded bay-attachment magic numbers with real GLB `Box3` anchor points, wrap rotating props in explicit axis-aligned pivot groups, and upgrade `scripts/validate-all-machines.mjs` to detect real 3D AABB collisions in exploded views across all 10 machines. Keep the existing `explodeVectors` structure in `machine3DConfig.js` (no new runtime dependencies) and tune only the colliding vectors until validation reports 0 collisions. Finish with a browser visual check of the affected machines.

### Files to modify
1. `frontend/src/data/industrialEnvironment.js`
   - Accept optional `anchors` (normalized GLB overall `Box3` + key component bounds like output shaft, input shaft, flanges, housing).
   - Snap `MACHINE-007`'s drum directly onto the output shaft tip (flush, zero gap), and anchor `MACHINE-001` pulley/loadShaft, `MACHINE-002`/`003`/`005`/`006`/`008`/`009`/`010` pipes, hoses, and coupled equipment to real GLB faces.
   - Replace raw `rotatingProps` Euler hacks with explicit `{ obj, axis }` / pivot-group entries.
2. `frontend/src/components/InductionMotor3DViewer.jsx`
   - After GLB load & normalization, pass the computed `overallBounds` and per-`componentKey` `Box3` bounds to `envRig.alignToModel(...)` (or construct/update coupled props once the GLB finishes loading so there is zero frame pop and fallback works gracefully).
   - Keep `explodeNodes` and `spinPivots` unchanged in contract, just double-check `cfg.spinAxis` matches every machine's shaft axis.
3. `scripts/validate-all-machines.mjs`
   - Add real **world-space AABB collision detection** for all 7 component groups at `explode = 1` (accounting for each GLB's normalization scale `2.5 / maxDim` and `isAnchorMesh` exclusions).
   - Fail validation if any two distinct component groups intersect beyond tolerance (`0.02 m` on all 3 axes) and list the exact colliding pairs + required separation delta along X/Y/Z.
   - Add a **spin-axis consistency check** verifying every `rotatingProps` entry and GLB `spinAxis` aligns with its shaft's longest bounding-box axis.
4. `frontend/src/data/machine3DConfig.js`
   - Fix every colliding `explodeVectors` entry reported by the upgraded validator across `MACHINE-001`..`MACHINE-010`, keeping disassembly order mechanically accurate (e.g., bolts/covers outward, gears/bearings/seals stacked cleanly along the shaft axis).
5. `docs/VALIDATION_REPORT_ALL_MACHINES.md`
   - Regenerated automatically by `node scripts/validate-all-machines.mjs`.

### Steps
1. Upgrade `scripts/validate-all-machines.mjs` first with real `Box3` exploded-view collision detection and run it to get the exact baseline list of colliding pairs across all 10 machines.
2. Audit `MACHINE-001`..`MACHINE-010` coupled equipment attachments and `spinAxis` values against each GLB's actual normalized bounding boxes.
3. Update `industrialEnvironment.js` + `InductionMotor3DViewer.jsx` to mount coupled equipment using real GLB `Box3` anchors and explicit axis-aligned spin pivots.
4. Fix all colliding `explodeVectors` in `machine3DConfig.js` until `node scripts/validate-all-machines.mjs` reports **0 exploded-view collisions** and **0 spin-axis mismatches**.
5. Run `npm run build` in `frontend/` and visually verify in the browser (starting with `MACHINE-007` side profile + exploded view, plus spot-checking the other machines).

### Failures & edge cases
- **GLB still loading when bay renders:** Bay shell (`buildBayShell`) renders immediately; coupled equipment (`buildCoupledEquipment`) attaches as soon as the GLB finishes loading via `envRig.attachCoupledEquipment(anchors)` so props never flash at a wrong hardcoded position.
- **Over-conservative AABB on L-shaped housings (e.g. volute casing enclosing impeller):** A single hollow outer shell's AABB overlaps internal parts at `explode = 0`, which is expected. At `explode = 1`, the shell is lifted clear on Y (or shifted along X/Z), so its AABB should no longer overlap any internal component. If a concave U-shaped frame still triggers a false positive, mark it explicitly in the validator with a documented reason instead of disabling collision checks globally.
- **AR / transparent background mode:** `envRig` is already `null` when `transparentBackground` is true, so WebAR camera mode is unaffected.

### Tests
- `node scripts/validate-all-machines.mjs` (must pass: 10/10 machines, 0 exploded-view AABB collisions, 0 spin-axis mismatches, plus all existing GLB/choreography/parity checks).
- `cd frontend && npm run build` (must succeed cleanly).
- Visual browser check of `MACHINE-007` (3/4, side profile verifying drum is flush with output shaft and spinning coaxially, exploded view) and all machines that had `explodeVectors` changed.

### Alternatives
- **Manual coordinate tweaking per machine:** Faster for 1 machine, guarantees drift/bugs across 10 machines and fails whenever a GLB changes.
- **Full Blender re-export with baked animations:** High effort and risks breaking the existing `node` name mapping and Unity parity (`sync-machines-to-unity.mjs`).
- **Automatic radial explode algorithm:** Avoids some collisions but destroys mechanical disassembly order (shafts/seals/gears should slide along the shaft axis, not scatter like shrapnel).

### Trade-offs
- Coupled bay equipment appears once the GLB finishes loading (typically <1s locally) rather than at frame 0 before the machine exists.
- Strictly non-overlapping AABBs in exploded view can spread a couple of wide machines slightly farther apart, which may need a minor `cameraOffset` tweak on those machines.

### What can't be undone
Nothing: all changes are local code/config updates tracked in git (`industrialEnvironment.js`, `InductionMotor3DViewer.jsx`, `machine3DConfig.js`, `validate-all-machines.mjs`). The existing GLB source assets and Unity exports are not destructively overwritten.

### What's still uncertain
- Exact baseline list of colliding exploded-view pairs across `MACHINE-001`..`MACHINE-010` (will be known immediately once Step 1 runs the upgraded validator).
- Whether any of the 10 machines have concave/ring housings whose AABBs wrap another part even when visually clear (Step 1 will surface them explicitly).
- Whether you want `Moh4696/open-3d-skills` cloned into `.agents/skills/` or prefer to rely on the 18 `threejs-*` skills already installed.

## Review record
- Second-model external review (`gstack-autoplan run`) was not executed because `gstack-autoplan` binary is not present under `~/.gemini/antigravity-cli/skills/gstack/bin/` in this environment (global install symlinked skill markdown files). Plan is ready for direct owner review.
