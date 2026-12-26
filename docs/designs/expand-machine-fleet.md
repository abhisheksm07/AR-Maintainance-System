# Expand IndusXR Machine Fleet (Real-World Assets, Problems & Use Cases)

## ELI5
IndusXR now has 4 realistic 3D machines and 20 troubleshooting guides. This plan expands it into a full multi-industry plant library by downloading **6 more real-scale, named-part `.glb` machines** from Engine-X (`engx3d.com`, free CC BY-NC 4.0) — covering thermal cooling, hydraulics, heavy planetary drives, process valves, backup power alternators, and turbochargers. Each new machine gets real-world plant use cases, real sensor thresholds, a full safety-gated maintenance procedure, and **5 real troubleshooting guides** (bringing the catalog to **10 machines × 50 problems**). Before adding them, we also remove the hardcoded `MACHINE-001..004` lists so every dropdown, AR picker, and telemetry router automatically supports the entire fleet. Nothing downloads or builds until you approve.

## Before → after
- **Before:** 4 machines (`MACHINE-001..004`), 4 procedures, 20 troubleshoot guides. `MobileARPage.jsx`, `FixesCatalogPage.jsx`, `telemetryEngine.js`, and `InductionMotor3DViewer.jsx` hardcode machine IDs in `if/else` blocks and `<option>` lists.
- **After:** **10 realistic machines** (`MACHINE-001..010`), **10 full safety-gated procedures**, **50 real-world problem & quick-fix guides** across 8 industrial sectors (Motors, Pumping, Pneumatics, Gearboxes, Thermal/Heat Transfer, Hydraulics, Flow Control/Valves, Power Generation & Turbomachinery), plus data-driven configs so adding future machines needs zero UI edits.

## Why it matters
A plant rarely runs just motors and pumps. Covering heat exchangers, hydraulic cylinders, planetary gearboxes, gate valves, alternators, and turbochargers turns IndusXR into a realistic cross-plant maintenance platform with authentic failure modes (fouling, seal bypass, cavitation, surging, stem packing leaks, voltage droop, oil coking) — ideal for real training scenarios and a standout 7th-sem PBL demo.

## What caused this work
1. User asked to *"add more assets and real world machines with real problems and real use cases"* via `/gstack-autoplan`.
2. Engine-X (`engx3d.com/3d-models`) has **14 additional free named-part `.glb` models** ready to download (same format and license as the 4 we already wired successfully).

## Big decisions
1. **d1 — How many new machines to add now**
   - `d1a` *(recommended)*: **Add 6 high-impact industrial machines** (`MACHINE-005..010`, total **10 machines / 50 guides / 10 procedures**):
     - `MACHINE-005`: Plate Heat Exchanger (`plate-heat-exchanger`) — *Dairy / Chemical / HVAC Cooling*
     - `MACHINE-006`: Hydraulic Cylinder & Power Unit (`hydraulic-cylinder`) — *Stamping Presses / Heavy Handling*
     - `MACHINE-007`: Planetary Gearbox Reducer (`planetary-gearbox`) — *Wind Turbines / Mining / Mixers*
     - `MACHINE-008`: Industrial Gate Valve (`gate-valve`) — *Oil & Gas / Water Isolation*
     - `MACHINE-009`: Synchronous Alternator / DG Set (`alternator`) — *Backup Power / Hospitals / Data Centers*
     - `MACHINE-010`: Journal-Bearing Turbocharger (`turbocharger`) — *Diesel Generators / Marine / Heavy Fleet*
   - `d1b`: **Add 10 industrial machines** (all 6 above + `butterfly-valve`, `v-belt-drive`, `submerged-cargo-pump`, `marine-diesel-engine` → **14 machines / 70 guides / 14 procedures**; adds ~15–25 MB more GLBs and much more seed/QA work).
   - `d1c`: **Add all 14 remaining Engine-X models** (includes automotive `car-engine`, `car-differential`, `manual-gearbox`, and `turbofan-engine` → dilutes the industrial plant focus).
2. **d2 — Refactor hardcoded machine switches before expanding**
   - `d2a` *(recommended)*: **Yes** — move 3D GLB paths/mesh-mapping/spin/explode rules into `frontend/src/data/machine3DConfig.js`, load machine pickers dynamically from `GET /api/machines` in `MobileARPage.jsx` and `FixesCatalogPage.jsx`, and store `faultMap` metadata in `machineCatalogData.js` (so `telemetryEngine.js` stays generic with zero `if (machineId === ...)` chains).
   - `d2b`: Keep appending `if/else` blocks for each machine (brittle, misses newly registered Admin machines).
3. **d3 — Bigger outcome *(recommended off)***: Add an **Industry Use-Case Scenario Simulator** (interactive multi-machine fault chains, e.g., *"Heat Exchanger Fouling → Motor Overheat → Emergency Valve Isolation"*). *What it takes:* cross-machine scenario engine, linked workflow UI, extra telemetry coupling. Skip for now — individual machine use cases + real problems already cover the request cleanly.

## Implementation plan
The problem is that IndusXR only covers 4 machine types and hardcodes their IDs across 4 files, making fleet expansion repetitive and error-prone. The one idea is to download the 6 verified Engine-X `.glb` models, inspect their exact node names to build accurate component mappings, and switch 3D mapping, AR/Fixes pickers, and telemetry routing to clean data-driven configs. We reuse our existing `Machine`, `MaintenanceProcedure`, `TroubleshootGuide`, `InductionMotor3DViewer`, `TroubleshootGuidePanel`, and `ensureSeedData()` upsert flow. Nothing is deleted; `MACHINE-001..004` stay identical.

### Files & Steps
1. **Download & inspect real `.glb` assets**
   - Fetch exact `.glb` URLs from `engx3d.com/3d-models/{plate-heat-exchanger,hydraulic-cylinder,planetary-gearbox,gate-valve,alternator,turbocharger}`.
   - Save under `frontend/public/assets/models/` (`plate_heat_exchanger.glb`, `hydraulic_cylinder.glb`, `planetary_gearbox.glb`, `gate_valve.glb`, `synchronous_alternator.glb`, `turbocharger.glb`).
   - Validate glTF v2 magic bytes and inspect every mesh/node name + bounding box pivot with Node before writing mapping rules.
2. **Data-driven config cleanup (zero more `if/else` chains)**
   - Create `frontend/src/data/machine3DConfig.js` exporting per-machine `{ modelUrl, mapPart(rawName), isOuterShell(rawName), getSpinGroup(rawName), explodeVectors, cameraOffset }` for `MACHINE-001..010`.
   - Slim `frontend/src/components/InductionMotor3DViewer.jsx` to consume `machine3DConfig.js`.
   - Update `MobileARPage.jsx` and `FixesCatalogPage.jsx` to populate machine dropdowns/tabs dynamically from `GET /api/machines`.
   - Refactor `backend/src/services/telemetryEngine.js` to read fault routing from a clean `FAULT_ROUTING_MAP` keyed by `machineId` (with safe fallback for custom admin machines).
3. **Add real machines, use cases, procedures & 30 new problem guides**
   - Extend `backend/src/seed/machineCatalogData.js`: add `MACHINE-005..010` with authentic specs, categories, locations, plant use cases, real sensor thresholds, 7 mapped components each, and 6 new safety-gated `MaintenanceProcedure`s.
   - Extend `backend/src/seed/troubleshootCatalogData.js`: add 30 guides (5 realistic problems per new machine — e.g., plate fouling, gasket bypass, hydraulic rod drift, oil aeration, sun-gear wear, stem packing leak, AVR voltage droop, brush wear, coking, boost surge).
   - Update `backend/src/models/Machine.js` only if adding optional `useCases: [String]` / `industrySector: String` (additive, non-breaking).
4. **Show real-world use cases in UI**
   - Display `useCases` chips on `MachineLibrary.jsx` and `MachineDetailsPage.jsx` so operators/evaluators immediately see *where* each machine runs in industry.
5. **Verification & Tests**
   - Validate all 10 GLB files (glTF v2 header + size + non-empty meshes).
   - Validate all 10 machines, 10 procedures, and 50 troubleshoot guides (unique codes, every `affectedComponentKey` exists on its machine, every `recommendedProcedureCode` resolves).
   - `node --check` on all touched backend files + `npm run build` in `frontend/`.
   - Confirm `MobileARPage` & `FixesCatalogPage` list all 10 machines dynamically.

### Alternatives
- **Generate 6 new machines via AI text-to-3D (Meshy/Tripo):** Rejected because Engine-X gives free, real-scale engineering CAD assemblies with **named internal parts** (essential for Explode/X-Ray/click-to-inspect), whereas AI meshes are single fused shells with no internal mechanics.
- **Keep adding machines as raw `if/else` blocks in `InductionMotor3DViewer.jsx`:** Rejected because the file is already 732 lines; splitting out `machine3DConfig.js` cuts complexity dramatically.

### Trade-offs
- Adds ~15–25 MB of `.glb` files to `frontend/public/assets/models/` (loaded lazily only when a machine is opened, and network-first in `sw.js`).
- Requires crediting *Engine-X by Parth Parmar (engx3d.com)* under CC BY-NC 4.0 (educational/non-commercial use — ideal for a PBL project).

### What can't be undone
Nothing: all new `.glb` files are additive static assets, all DB additions are idempotent MongoDB upserts, and existing `MACHINE-001..004` data and routes stay unchanged.

### What's still uncertain
- Exact `.glb` download filenames/sizes and internal node names on `engx3d.com` for those 6 models (will be fetched & inspected before writing `machine3DConfig.js`).
- Whether `hydraulic-cylinder` includes a hydraulic pump or just the cylinder assembly (if cylinder-only, name it `Hydraulic Actuator Cylinder` honestly to match the geometry).

## Review record
- Second-model read (`gstack-autoplan run`) **skipped**: this session's sandbox blocks Git Bash (`msys-2.0` `0xC0000022`) and writes to `~/.gstack`. Never substituted with a self-review.
