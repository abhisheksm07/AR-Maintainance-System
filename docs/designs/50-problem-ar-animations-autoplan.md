# Full 50-Problem AR Solutions, Animations & New 3D Components

> **Design doc status:** Awaiting owner approval (`gstack-autoplan`, degraded mode — Windows sandbox Git Bash `0xC0000022` blocks `gstack-autoplan run` second-model runner and `gstack-owner-brief`, so CEO/Eng/Design/DX passes were run directly against the live codebase). No code has been edited yet.

## ELI5
Right now IndusXR lists **50 different machine problems** (5 real faults per machine across all 10 machines), but clicking **"Start guided fix"** sends all 5 problems on a machine to the **exact same single procedure and animation timeline**. Clicking **"Open AR guide"** is even thinner: it drops the problem completely and shows only a static glowing part with no moving tools. This plan gives **every single one of the 50 problems its own tailored multi-step animated 3D solution**, adds **6 missing procedural 3D maintenance tools** so we stop misusing the wrong tool (like showing a seal kit for a cooling fan), and wires full step-by-step playback into **both Camera AR (`MobileARPage.jsx`) and the guided procedure cockpit (`MaintenanceProcedurePage.jsx`)**. Every prop keeps using our real CAD-node anchoring (`resolveNodeAnchor`, `nodeMatch`, zero floating tools) and keeps existing Unity `step_choreography.json` compatibility intact.

## Before → after
| Area | Before (Current) | After (This Plan) |
|---|---|---|
| Unique problem animations | **10** (all 5 problems/machine share 1 `PROC-*`) | **50** (every `GUIDE-*` has its own tailored animated solution) |
| `stepChoreography.js` lookup | `(machineId, stepNumber)` only | `guideCode` first (`GUIDE_CHOREOGRAPHY`), fallback `(machineId, stepNumber)` |
| Camera AR (`MobileARPage.jsx`) | Static highlight only (drops choreography & fault state) | Full animated 3D step playback + Play/Pause/Replay/Speed/Scrub + Prev/Next + callout + fault simulation |
| Guided Procedure (`MaintenanceProcedurePage.jsx`) | Always plays generic `PROC-*` steps | Plays exact `?guide=` problem's tailored animations & fault state when launched from a problem |
| Procedural 3D tool kit (`xrActionProps.js`) | 12 props (some reused awkwardly) | **18 props** (+6 authentic industrial tools: Vibration Analyzer, Feeler Gauge, Grease Gun, Megger Tester, CIP Spray Lance, Belt Tension Gauge) |
| Deep links (`FixesCatalogPage.jsx`) | `?part=&xray=&explode=` (loses problem ID) | `?guide=GUIDE-...&part=&xray=&explode=` on both **Open AR guide** and **Start guided fix** |
| Unity compatibility | `STEP_CHOREOGRAPHY[machineId][stepNumber]` | **100% preserved** (zero breaking changes; optional export script later) |

## Why it matters
A technician diagnosing **bearing wear** needs to see a **magnetic vibration analyzer on the bearing housing**, a **2-jaw puller removing the bearing**, and a **grease gun servicing the race** — not the exact same cooling-fan air-nozzle sequence meant for **overheating**. Tailored 3D animations turn IndusXR from a static catalog into a true problem-specific maintenance trainer on both Desktop and Camera AR.

## What caused this work
User caught during `/gstack-review` that checking the problem list across all 10 machines showed identical AR animations for different faults. Verified in source:
- `backend/src/seed/troubleshootCatalogData.js`: 20 guides → 4 unique `recommendedProcedureCode`s.
- `backend/src/seed/expandedTroubleshootData.js`: 30 guides → 6 unique `recommendedProcedureCode`s.
- `frontend/src/data/stepChoreography.js:374-379`: keyed only by `(machineId, stepNumber)`.
- `frontend/src/pages/MobileARPage.jsx:223-239`: never imports choreography or passes `choreography`/`animationState`/`callout`.

## Big decisions
1. **D1 — Choreography storage & DB scope (`d1a` recommended):**
   - `d1a (recommended)`: Put all **50 tailored animated solutions** in a clean new frontend module `frontend/src/data/guideChoreography.js` keyed by `guideCode` (`GUIDE-*`), zero MongoDB migration needed, instant offline load in Web + Camera AR + Mobile Viewer.
   - `d1b`: Store all 50 multi-step timelines in MongoDB (`Procedure` collection, 50 documents). *Cost:* requires DB re-seed + migration, breaks offline mobile viewer fallback, duplicates `nodeMatch` across DB and frontend.
2. **D2 — New 3D tool props (`d2a` recommended):**
   - `d2a (recommended)`: Build all **6 new procedural PBR 3D props** in `frontend/src/data/xrActionProps.js` (`VibrationAnalyzer`, `FeelerGaugeSet`, `GreaseGun`, `InsulationTester`, `UltrasonicCleanerWand`, `BeltTensionGauge`) — zero external GLB downloads, instant load, contact-anchored via `toAnchorInfo()`.
   - `d2b`: Reuse only the existing 12 props. *Cost:* bearing grease, megger insulation tests, belt tension, CIP plate descaling, and feeler-gap checks look generic/inaccurate.
3. **D3 — Camera AR cockpit UI (`d3a` recommended):**
   - `d3a (recommended)`: Extract one tiny shared `ChoreoControlsBar.jsx` reused by both `MaintenanceProcedurePage.jsx` and `MobileARPage.jsx`, adding a compact floating **Problem Fix Mode** HUD in Camera AR (Step `1/N`, Prev/Next, Play/Pause/Replay/Speed, live fault preview toggle) without blocking the camera feed.
   - `d3b`: Duplicate playback controls directly inside `MobileARPage.jsx`. *Cost:* two copies drifting out of sync (violates single-source-of-truth).
4. **D4 — Bigger outcome (recommended OFF):**
   - Auto-export `guide_choreography.json` into Unity VR (`Assets/Resources/IndusXR/`) so Unity also plays all 50 problem-specific sequences. *Status:* **recommended off** for this pass (keep scope crisp to Web + Camera AR; add Unity export as a clean follow-up script once you visually approve the 50 animations).

---

## Think-It-Through Summary (CEO / Eng / Design / DX)
- **CEO:** Fixes the #1 core product promise ("each real machine problem gets its own visual AR fix"). Keeps existing 10 procedures and Unity intact; zero DB downtime.
- **Engineer:** Reuses `InductionMotor3DViewer.jsx`, `resolveNodeAnchor`, `nodeMatch`, `toAnchorInfo()`, and `meshMoves` untouched. Every single `guideCode`, `target`, `nodeMatch`, and `prop.type` gets programmatically audited against the real backend seeds and all 10 GLBs in `frontend/public/assets/models/`.
- **Designer:** Empty/fallback state: when a user opens `/ar/MACHINE-001` directly without `?guide=`, show a compact problem picker chip strip in the AR HUD so they can jump straight into any of the 5 problems (or keep free-inspect mode). Loading/finished: holds cleanly on the final instructional pose with Replay button ready.
- **DX lead:** One declarative registry (`GUIDE_CHOREOGRAPHY`) with clear JSDoc schema + one Node validator script (`scripts/validate-guide-choreography.mjs`) that fails loudly if any of the 50 `guideCode`s, `prop.type`s, `target` keys, or `nodeMatch` strings is missing or misspelled.

---

## Part 1: New 3D Components Needed (6 Procedural Props in `xrActionProps.js`)
Zero external `.glb` downloads — all 6 follow the exact `{ group, update(localT, beat, anchorInfo, ctx), dispose() }` contract and reuse `toAnchorInfo()`, `buildTangentBasis()`, and pooled geometries:

| # | Prop Type | Physical 3D Geometry | Contact & Motion Behavior | Live Canvas Readout / Effect |
|---|---|---|---|---|
| 13 | `VibrationAnalyzer` | Yellow/slate handheld FFT unit + magnetic piezo puck + coiled wire | Puck snaps flush onto `surfacePoint` along `normal`; wire connects dynamically to unit | Live RMS `mm/s`: `12.4` → `1.8 OK` (green) |
| 14 | `FeelerGaugeSet` | Brushed steel pivot housing + fanning precision blades | Active blade slides smoothly *into* clearance gap (`0.0–0.5`), holds, retracts | Blade label (`0.05 mm` / `0.20 mm`) + green pass ring |
| 15 | `GreaseGun` | Pistol-grip barrel + flex whip + brass zerk coupler | Coupler locks onto `surfacePoint`, trigger squeezes, amber grease bead extrudes | Translucent lithium EP2 grease bead ring grows at seam |
| 16 | `InsulationTester` | Orange CAT IV Megger body + 2 pooled red/black test leads (same proven 2×6 segment solver as `Multimeter`) | Probe tips touch winding/terminal center during `0.25–0.90` | `0.8 MΩ LOW` → `>250 MΩ OK` (emerald) |
| 17 | `UltrasonicCleanerWand` | Stainless lance + brass flat-fan nozzle + pulsing spray sheet | Sweeps side-to-side across `surfacePoint` tangent plane | Translucent cyan/amber CIP spray cone + particles |
| 18 | `BeltTensionGauge` | Brushed steel straightedge bar + center deflection plunger | Straightedge spans pulley faces along `side`; center plunger presses down | `18 mm LOOSE` → `7 mm OK` |

*(No GLB re-modeling or Blender re-bake required — all 10 Blender `5.3.1` GLBs already have 650 individually named nodes covering every target below.)*

---

## Part 2: Complete Matrix of All 50 Problem-Specific Solutions & Animations

Every problem below uses **3–4 tailored beats** (`durationSec` `5.5–8.0s`), opens in the optimal view mode (`XRAY`/`EXP`/`SOLID`), starts with the matching live **fault animation state**, and ends with a green pass/verify beat.

### `MACHINE-001` — Electric Induction Motor (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence (Props + `meshMoves` + `nodeMatch`) |
|---|---|---|---|
| `GUIDE-MTR-OVERHEAT` | Motor Overheating & Blocked Cooling Airflow | `EXP` / `OVERHEATING` | 1. `IrThermometer` scan `Motor frame` (`92 °C`) → 2. `TorqueWrench` (`end shield bolt`, `LOOSEN`) + slide `fan cover` back → 3. `AirNozzle` + `UltrasonicCleanerWand` blow fins clean → 4. `IrThermometer` verify (`54 °C OK`) |
| `GUIDE-MTR-VIBRATION` | Bearing Wear & High Radial Vibration | `XRAY+EXP` / `VIBRATION` | 1. `VibrationAnalyzer` on bearing (`11.2 mm/s`) → 2. `BearingPuller` pull `cooling fan` + expose DE/NDE bearing → 3. `GreaseGun` pack fresh EP2 grease + `SealSwapKit` bearing swap → 4. `VibrationAnalyzer` verify (`1.5 mm/s OK`) |
| `GUIDE-MTR-OVERLOAD` | Mechanical Overload & High Shaft Torque | `XRAY` / `OVERLOAD` | 1. `DiagnosticProbe` laser shaft alignment check → 2. `TorqueWrench` (`end shield bolt`) + `FeelerGaugeSet` air-gap check → 3. `Multimeter` amp/load reading check (`28.5 A` → `22.0 A OK`) → 4. `IrThermometer` steady load check |
| `GUIDE-MTR-PHASE-IMBALANCE` | Phase Imbalance & Loose Terminal Connection | `EXP` / `ARC_FAULT` | 1. `BreakerUnit` `FLIP_OFF` + `LotoPadlock` `CLAMP` → 2. Lift `terminal box lid` + `Multimeter` (`terminal block`, `415 V` → `0.0 V AC`) → 3. `TorqueWrench` (`TORQUE`) tighten lug terminals → 4. `Multimeter` balanced voltage (`415 V OK`) |
| `GUIDE-MTR-NO-START` | Motor Fails to Start / Trips Immediately | `XRAY` / `START_FAILURE` | 1. `BreakerUnit` `FLIP_OFF` → `SWAP_FUSE` blown phase fuse → 2. `LotoPadlock` `CLAMP` + lift `terminal box lid` → 3. `InsulationTester` (`stator coil`, `0.8 MΩ` → `>250 MΩ OK`) → 4. `BreakerUnit` `FLIP_ON` + `runTest` |

### `MACHINE-002` — Centrifugal Process Pump (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-PMP-CAVITATION` | Cavitation, Gravel Noise & Impeller Pitting | `XRAY+EXP` / `VIBRATION` | 1. `PressureGauge` (`suction flange`, `BLEED` NPSH check) → 2. Slide `suction flange` + `AirNozzle` clear inlet strainer → 3. `XRAY+EXP` inspect `impeller` + `FeelerGaugeSet` wear-ring clearance → 4. `PressureGauge` (`discharge flange`, `RISE` steady) |
| `GUIDE-PMP-SEAL-LEAK` | Mechanical Seal Leakage & Dripping Gland | `XRAY+EXP` / `LEAKAGE` | 1. `BreakerUnit` `FLIP_OFF` + `PressureGauge` (`BLEED` `0.0 bar`) → 2. `TorqueWrench` loosen `motor mounting bolt` + pull `flexible coupling` → 3. `SealSwapKit` (`mechanical seal`, green seating ghost) → 4. `PressureGauge` (`RISE` zero drip) |
| `GUIDE-PMP-OVERHEAT` | Volute Overheating / Dead-Head Operation | `XRAY` / `OVERHEATING` | 1. `IrThermometer` scan `volute casing` (`88 °C`) → 2. `PressureGauge` (`discharge flange`, `BLEED` relieve dead-head) → 3. `OilServiceKit` (`DRAIN` + `FILL` bearing housing oil) → 4. `IrThermometer` verify (`48 °C OK`) |
| `GUIDE-PMP-LOW-FLOW` | Low Discharge Flow & Head Pressure | `EXP` / `LOW_PERF` | 1. `PressureGauge` (`discharge flange`, low head) → 2. Slide `suction flange` + `UltrasonicCleanerWand` flush strainer → 3. `FeelerGaugeSet` check impeller wear ring gap → 4. `PressureGauge` (`RISE` nominal `4.2 bar`) |
| `GUIDE-PMP-OVERLOAD` | Shaft Misalignment & Torque Overload | `XRAY+EXP` / `OVERLOAD` | 1. `VibrationAnalyzer` on `bearing housing` (`9.8 mm/s`) → 2. `DiagnosticProbe` laser shaft alignment (`±0.02 mm`) → 3. `TorqueWrench` (`motor mounting bolt`, `TORQUE` green) → 4. `VibrationAnalyzer` verify (`1.4 mm/s OK`) |

### `MACHINE-003` — Rotary Screw Air Compressor (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-CMP-OVERHEAT` | High Discharge Temperature & Fouled Aftercooler | `EXP` / `OVERHEATING` | 1. `IrThermometer` scan `aftercooler` (`104 °C`) → 2. `PressureGauge` (`BLEED` `0.0 bar`) → 3. `UltrasonicCleanerWand` + `AirNozzle` flush cooling fins → 4. `IrThermometer` verify (`62 °C OK`) |
| `GUIDE-CMP-VIBRATION` | Compressor Knocking & Excessive Vibration | `XRAY+EXP` / `VIBRATION` | 1. `VibrationAnalyzer` on `airend` (`13.1 mm/s`) → 2. Slide `belt guard` + `TorqueWrench` tighten mounts → 3. `DialIndicator` check rotor radial/axial play → 4. `VibrationAnalyzer` verify (`1.9 mm/s OK`) |
| `GUIDE-CMP-LOW-PRESSURE` | Low Air Pressure & Restricted Intake Filter | `EXP` / `LOW_PERF` | 1. `PressureGauge` (low receiver pressure) → 2. Lift `intake air filter` + `AirNozzle` blow dust → 3. `SealSwapKit` swap clogged filter cartridge → 4. `PressureGauge` (`RISE` `7.5 bar OK`) |
| `GUIDE-CMP-OIL-CARRYOVER` | Oil Carryover, Condensate & Separator Clog | `XRAY+EXP` / `LEAKAGE` | 1. `PressureGauge` (`BLEED` receiver `0.0 bar`) → 2. `XRAY+EXP` expose `oil separator` + `SealSwapKit` swap element → 3. `OilServiceKit` (`DRAIN` condensate + `FILL` ISO VG 46) → 4. `PressureGauge` (`RISE` clean) |
| `GUIDE-CMP-OVERLOAD` | Drive Motor Overload & Belt Slippage | `SOLID` / `OVERLOAD` | 1. `BreakerUnit` `FLIP_OFF` + `LotoPadlock` `CLAMP` → 2. Slide `belt guard` off + `BeltTensionGauge` (`18 mm` → `7 mm OK`) → 3. `TorqueWrench` torque `motor pulley` & flywheel → 4. `BreakerUnit` `FLIP_ON` + `runTest` |

### `MACHINE-004` — Industrial Helical Gearbox (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-GBX-OVERHEAT` | Oil Sump Overheating & Blocked Breather | `EXP` / `OVERHEATING` | 1. `IrThermometer` scan `lower housing` (`96 °C`) → 2. `AirNozzle` clear `breather` vent → 3. `OilServiceKit` (`DRAIN` dark oil + `FILL` ISO VG 220) → 4. `IrThermometer` verify (`61 °C OK`) |
| `GUIDE-GBX-GEAR-WEAR` | Gear Tooth Pitting, Spalling & Vibration | `XRAY+EXP` / `VIBRATION` | 1. `VibrationAnalyzer` on housing (`10.6 mm/s`) → 2. `TorqueWrench` (`cover bolt`, `LOOSEN`) + lift `inspection cover` → 3. `DialIndicator` measure gear tooth backlash → 4. `TorqueWrench` (`cover bolt`, `TORQUE` green) |
| `GUIDE-GBX-SEAL-LEAK` | Double-Lip Shaft Oil Seal Weepage | `XRAY+EXP` / `LEAKAGE` | 1. `OilServiceKit` (`DRAIN` below shaft line) → 2. `BearingPuller` pull coupling hub → 3. `SealSwapKit` swap double-lip Viton oil seal + `GreaseGun` pack lip → 4. `OilServiceKit` (`FILL` to sight glass) |
| `GUIDE-GBX-OVERLOAD` | Output Shaft Torque Overload / Jammed Conveyor | `XRAY+EXP` / `OVERLOAD` | 1. `BreakerUnit` `FLIP_OFF` + `LotoPadlock` `CLAMP` → 2. `DiagnosticProbe` check output coupling alignment → 3. `TorqueWrench` (`cover bolt`, `TORQUE`) + inspect pinion → 4. `VibrationAnalyzer` verify steady load |
| `GUIDE-GBX-BEARING-PLAY` | Tapered Bearing Noise & Axial End-Play | `XRAY+EXP` / `VIBRATION` | 1. `VibrationAnalyzer` on bearing cap (`9.2 mm/s`) → 2. `DialIndicator` measure axial end-play (`0.18 mm` → `0.04 mm`) → 3. `FeelerGaugeSet` shim preload check + `GreaseGun` → 4. `TorqueWrench` torque bearing retainer |

### `MACHINE-005` — Plate Heat Exchanger (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-PHE-FOULING` | Plate Pack Scaling, Fouling & Reduced Cooling | `XRAY+EXP` / `OVERHEATING` | 1. `PressureGauge` (`hot water inlet`, `BLEED` `0.0 bar`) → 2. `TorqueWrench` (`tightening nut`, `LOOSEN`) + open pack → 3. `UltrasonicCleanerWand` descale corrugated plates → 4. `PressureGauge` (`RISE` ΔT restored) |
| `GUIDE-PHE-GASKET-LEAK` | External Drip or Inter-Channel Gasket Bypass | `EXP` / `LEAKAGE` | 1. `PressureGauge` (`hot water inlet`, `BLEED` `0.0 bar`) → 2. `TorqueWrench` (`tightening nut`, `LOOSEN`) → 3. `SealSwapKit` (`flange gasket`, green seating ghost) → 4. `TorqueWrench` (`TORQUE` diagonal) + hydro test |
| `GUIDE-PHE-UNEVEN-PACK` | Uneven Tie-Bolt Tension & Cocked Pressure Plate | `EXP` / `OVERLOAD` | 1. `FeelerGaugeSet` measure pack dimension A (uneven) → 2. `TorqueWrench` (`tightening nut`, `LOOSEN` evenly) → 3. `TorqueWrench` (`TORQUE` star pattern to spec) → 4. `FeelerGaugeSet` verify A ±1 mm |
| `GUIDE-PHE-PORT-VIB` | Pipe Strain & Port Flange Water Hammer | `SOLID` / `VIBRATION` | 1. `VibrationAnalyzer` on DN100 port (`8.4 mm/s`) → 2. `PressureGauge` (`hot water inlet`, spike dampened) → 3. `TorqueWrench` torque port flange bolts → 4. `VibrationAnalyzer` verify (`1.2 mm/s OK`) |
| `GUIDE-PHE-CARRY-BAR` | Plate Misalignment & Sticking Carrying Bar | `EXP` / `LOW_PERF` | 1. `AirNozzle` clear debris from carrying bar → 2. `GreaseGun` apply light anti-seize along bar guide → 3. `FeelerGaugeSet` verify uniform plate pitch → 4. `TorqueWrench` (`tightening nut`, `TORQUE`) |

### `MACHINE-006` — Hydraulic Actuator & Gear Pump (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-HYD-ROD-LEAK` | Rod Seal Blow-Out & External Oil Leak | `XRAY+EXP` / `LEAKAGE` | 1. `PressureGauge` (`BLEED` hydraulic line `0.0 bar`) → 2. `TorqueWrench` loosen rod gland + slide wiper → 3. `SealSwapKit` swap rod seal & wiper + `GreaseGun` lube → 4. `PressureGauge` (`RISE` zero weep) |
| `GUIDE-HYD-DRIFT` | Internal Piston Bypass & Cylinder Load Drift | `XRAY+EXP` / `LOW_PERF` | 1. `PressureGauge` (decaying holding pressure) → 2. `XRAY+EXP` pull `piston` + `FeelerGaugeSet` check bore wear → 3. `SealSwapKit` replace piston U-cup seal → 4. `PressureGauge` (`RISE` holds steady) |
| `GUIDE-HYD-OVERHEAT` | Hydraulic Oil Overheating (`> 68 °C`) | `EXP` / `OVERHEATING` | 1. `IrThermometer` scan `oil tank` / `pump housing` (`76 °C`) → 2. `OilServiceKit` (`DRAIN` oxidized oil + `FILL` ISO VG 46) → 3. `AirNozzle` clean tank breather & cooler → 4. `IrThermometer` verify (`46 °C OK`) |
| `GUIDE-HYD-AERATION` | Oil Aeration, Cavitation & Jerky Stroke | `XRAY` / `VIBRATION` | 1. `VibrationAnalyzer` on `pump housing` (`10.2 mm/s`) → 2. `TorqueWrench` torque suction line clamps airtight → 3. `PressureGauge` bleed entrained air (`BLEED` → `RISE`) → 4. `VibrationAnalyzer` verify smooth stroke |
| `GUIDE-HYD-VALVE-STUCK` | Directional Valve Sticking & Pressure Spike | `EXP` / `OVERLOAD` | 1. `PressureGauge` (`BLEED` `0.0 bar`) → 2. `Multimeter` test solenoid coil continuity (`OK`) → 3. `UltrasonicCleanerWand` flush spool bore + `SealSwapKit` O-rings → 4. `PressureGauge` (`RISE` crisp shift) |

### `MACHINE-007` — Planetary Gearbox Reducer (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-PLG-OVERHEAT` | Planetary Sump Overheating (`> 84 °C`) | `EXP` / `OVERHEATING` | 1. `IrThermometer` scan housing (`91 °C`) → 2. `OilServiceKit` (`DRAIN` dark gear oil + `FILL` synthetic) → 3. `AirNozzle` clean cooling surfaces → 4. `IrThermometer` verify (`58 °C OK`) |
| `GUIDE-PLG-SUN-WEAR` | Sun & Planet Gear Mesh Wear / Vibration | `XRAY+EXP` / `VIBRATION` | 1. `VibrationAnalyzer` (`12.0 mm/s`) → 2. `XRAY+EXP` expose `sun gear` & `planet gear` → 3. `DialIndicator` check sun/planet backlash → 4. `TorqueWrench` re-torque housing bolts |
| `GUIDE-PLG-OVERLOAD` | Carrier Torque Overload (`> 320 Nm`) | `XRAY+EXP` / `OVERLOAD` | 1. `BreakerUnit` `FLIP_OFF` + `LotoPadlock` `CLAMP` → 2. `DiagnosticProbe` verify output shaft alignment → 3. `TorqueWrench` (`TORQUE` output flange bolts) → 4. `VibrationAnalyzer` verify nominal run |
| `GUIDE-PLG-SEAL-LEAK` | Cassette Oil Seal Leak & Dust Ingress | `XRAY+EXP` / `LEAKAGE` | 1. `OilServiceKit` (`DRAIN` sump below lip) → 2. `BearingPuller` pull output coupling hub → 3. `SealSwapKit` install fresh cassette oil seal + `GreaseGun` → 4. `OilServiceKit` (`FILL` spec level) |
| `GUIDE-PLG-BEARING` | Planet Carrier Bearing Wear & Rumble | `XRAY+EXP` / `VIBRATION` | 1. `VibrationAnalyzer` (`8.9 mm/s`) → 2. `DialIndicator` measure carrier axial play → 3. `BearingPuller` pull worn bearing + `GreaseGun` pack fresh → 4. `VibrationAnalyzer` verify (`1.5 mm/s OK`) |

### `MACHINE-008` — OS&Y Rising-Stem Gate Valve (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-VLV-STEM-LEAK` | Stuffing Box / Stem Packing Leak | `XRAY+EXP` / `LEAKAGE` | 1. `PressureGauge` (`BLEED` line `0.0 bar`) → 2. `TorqueWrench` (`gland nut`, `LOOSEN`) → 3. `SealSwapKit` swap braided graphite packing rings → 4. `TorqueWrench` (`gland nut`, `TORQUE` even) |
| `GUIDE-VLV-PASSING` | Valve Seat Passing / Incomplete Shutoff | `XRAY+EXP` / `LOW_PERF` | 1. `PressureGauge` (`BLEED` downstream test) → 2. `XRAY+EXP` expose `wedge` & `seat ring` → 3. `FeelerGaugeSet` check seat gap + `UltrasonicCleanerWand` flush scale → 4. `PressureGauge` confirm zero passing |
| `GUIDE-VLV-STIFF-STEM` | Stiff / Seized Handwheel & High Torque (`> 85 Nm`) | `EXP` / `OVERLOAD` | 1. `TorqueWrench` measure breakaway torque (high) → 2. `AirNozzle` clean rising stem threads → 3. `GreaseGun` lubricate stem ACME threads & yoke nut → 4. `TorqueWrench` verify smooth `< 45 Nm` |
| `GUIDE-VLV-BONNET-WEEP` | Bolted Bonnet Gasket Weep & Thermal Stress | `EXP` / `OVERHEATING` | 1. `IrThermometer` check bonnet flange gradient → 2. `TorqueWrench` loosen bonnet studs evenly → 3. `SealSwapKit` install spiral-wound bonnet gasket → 4. `TorqueWrench` cross-pattern torque + hydro test |
| `GUIDE-VLV-VIBRATION` | Wedge Chatter & Pipeline Flow Vibration | `XRAY` / `VIBRATION` | 1. `VibrationAnalyzer` on `valve body` (`7.8 mm/s`) → 2. `DialIndicator` measure wedge guide play → 3. `TorqueWrench` torque flange & gland nuts → 4. `VibrationAnalyzer` verify (`1.1 mm/s OK`) |

### `MACHINE-009` — Brushless Synchronous Alternator (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-ALT-VOLTAGE-DROOP` | Output Voltage Droop / Unstable AVR Regulation | `EXP` / `ARC_FAULT` | 1. `BreakerUnit` `FLIP_OFF` + `Multimeter` (`0.0 V AC`) → 2. `TorqueWrench` check AVR sensing lug torque → 3. `Multimeter` test excitation voltage → 4. `BreakerUnit` `FLIP_ON` + `Multimeter` (`415 V OK`) |
| `GUIDE-ALT-OVERHEAT` | Stator Winding Overheating (`> 85 °C`) | `XRAY` / `OVERHEATING` | 1. `IrThermometer` scan `stator` (`98 °C`) → 2. `AirNozzle` blow lint off ventilation ducts → 3. `InsulationTester` (`stator`, `1.2 MΩ` → `>250 MΩ OK`) → 4. `IrThermometer` verify (`58 °C OK`) |
| `GUIDE-ALT-VIBRATION` | Bearing Wear & Generator Coupling Vibration | `XRAY+EXP` / `VIBRATION` | 1. `VibrationAnalyzer` on NDE bracket (`9.4 mm/s`) → 2. `DiagnosticProbe` laser align prime-mover coupling → 3. `GreaseGun` relubricate alternator bearings → 4. `VibrationAnalyzer` verify (`1.3 mm/s OK`) |
| `GUIDE-ALT-DIODE-FAIL` | Shorted Rotating Diode / Excitation Loss | `XRAY+EXP` / `START_FAILURE` | 1. `BreakerUnit` `FLIP_OFF` + `LotoPadlock` `CLAMP` → 2. `XRAY+EXP` expose `rotating rectifier hub` → 3. `Multimeter` forward/reverse diode check (`SHORT` → `DIODE OK`) → 4. `BreakerUnit` `FLIP_ON` + `415 V OK` |
| `GUIDE-ALT-OVERLOAD` | Generator Over-Torque & Frequency Sag | `SOLID` / `OVERLOAD` | 1. `BeltTensionGauge` / coupling check → 2. `Multimeter` verify 3-phase current balance → 3. `TorqueWrench` torque coupling disc bolts → 4. `Multimeter` verify `50 Hz / 415 V OK` |

### `MACHINE-010` — Journal-Bearing Turbocharger (5 Problems)
| `guideCode` | Problem | View / Fault State | Tailored Animated Fix Sequence |
|---|---|---|---|
| `GUIDE-TRB-OIL-COKE` | CHRA Heat Soak & Oil Coking Blockage | `XRAY+EXP` / `OVERHEATING` | 1. `IrThermometer` verify `turbine housing` cooled `< 50 °C` → 2. `OilServiceKit` (`DRAIN` coked oil line) → 3. `UltrasonicCleanerWand` flush CHRA oil gallery → 4. `OilServiceKit` (`FILL` clean flow verified) |
| `GUIDE-TRB-BEARING-PLAY` | Journal Bearing Play & Wheel Scuffing | `XRAY+EXP` / `VIBRATION` | 1. `TorqueWrench` loosen `compressor housing` + slide off → 2. `DialIndicator` measure axial/radial shaft play → 3. `SealSwapKit` swap floating journal bearing & thrust collar → 4. `DialIndicator` verify within spec |
| `GUIDE-TRB-LOW-BOOST` | Low Boost Pressure & Stuck Wastegate | `EXP` / `LOW_PERF` | 1. `PressureGauge` (low boost pressure) → 2. `GreaseGun` free wastegate hinge/actuator rod → 3. `FeelerGaugeSet` check wastegate flap seating → 4. `PressureGauge` (`RISE` target boost OK) |
| `GUIDE-TRB-OIL-LEAK` | Oil Seepage Into Compressor Intake Duct | `XRAY+EXP` / `LEAKAGE` | 1. Slide `compressor housing` off → 2. `UltrasonicCleanerWand` degrease intake duct & wheel → 3. `SealSwapKit` replace compressor piston-ring seal → 4. `PressureGauge` verify oil-free boost |
| `GUIDE-TRB-SURGE` | Compressor Surge & Over-Boost Spike | `XRAY+EXP` / `OVERLOAD` | 1. `VibrationAnalyzer` on CHRA (`11.4 mm/s`) → 2. `PressureGauge` test wastegate crack pressure → 3. `TorqueWrench` adjust actuator rod locknut → 4. `PressureGauge` (`RISE` smooth boost curve) |

---

## Implementation Plan

We will keep `STEP_CHOREOGRAPHY` untouched for Unity compatibility, add one new single-source-of-truth module `frontend/src/data/guideChoreography.js` holding all **50 tailored problem animations**, add **6 new procedural 3D tools** to `xrActionProps.js`, extract one tiny shared `ChoreoControlsBar.jsx` component, and wire `?guide=` through `FixesCatalogPage.jsx` → `MobileARPage.jsx` & `MaintenanceProcedurePage.jsx`. Nothing gets deleted, and zero MongoDB changes are required.

### Files to Add / Update
1. **`frontend/src/data/xrActionProps.js`** — add 6 new procedural props (`VibrationAnalyzer`, `FeelerGaugeSet`, `GreaseGun`, `InsulationTester`, `UltrasonicCleanerWand`, `BeltTensionGauge`) using `toAnchorInfo()`.
2. **`frontend/src/data/guideChoreography.js`** *(new)* — all **50** tailored `GUIDE_CHOREOGRAPHY[guideCode]` solutions (`title`, `machineId`, `faultAnimMode`, `durationSec`, `beats[]`) + `getGuideChoreography(guideCode)`.
3. **`frontend/src/data/stepChoreography.js`** — re-export `getGuideChoreography` and `GUIDE_CHOREOGRAPHY` cleanly alongside `getStepChoreography(machineId, stepNumber)`.
4. **`frontend/src/components/ChoreoControlsBar.jsx`** *(new small shared component)* — Play/Pause, Replay, Speed (`0.5× / 1× / 1.5×`), scrub bar, beat caption. Used by both `MobileARPage.jsx` and `MaintenanceProcedurePage.jsx`.
5. **`frontend/src/pages/FixesCatalogPage.jsx`** — append `&guide=${encodeURIComponent(selectedGuide.guideCode)}` to **both** `Open AR guide` and `Start guided fix` links.
6. **`frontend/src/pages/MobileARPage.jsx`** — read `?guide=`, display compact floating problem-step HUD (Prev/Next step, `ChoreoControlsBar`, problem switcher pills when no `?guide=`), pass `choreography`, `choreoPlaying`, `choreoSpeed`, `choreoReplayKey`, `choreoSeek`, `onChoreoBeat`, `callout`, and `animationState` to `<InductionMotor3DViewer />`.
7. **`frontend/src/pages/MaintenanceProcedurePage.jsx`** — read optional `?guide=`; when present, drive the active choreography & fault `animationState` from `GUIDE_CHOREOGRAPHY[guideCode]` (with seamless fallback to `STEP_CHOREOGRAPHY[machineId][stepNumber]` for direct procedure links).
8. **`scripts/validate-guide-choreography.mjs`** *(new validator)* — verifies all **50/50** backend `guideCode`s are covered, every `prop.type` exists in `VALID_PROP_TYPES`, every `target` exists in `machine3DConfig.js`, and every `nodeMatch` matches `≥ 1` real `.glb` node across all 10 machines!

### Failure Modes & Tests
- **Missing/unknown `?guide=` query param:** silently falls back to `STEP_CHOREOGRAPHY[machineId][stepNumber]` (or free-inspect mode in AR), never crashes.
- **Unmatched `nodeMatch`:** `resolveNodeAnchor` already falls back cleanly to `target` componentKey, and `validate-guide-choreography.mjs` catches any typo before shipping.
- **Camera AR performance:** all 6 new props use lightweight primitive geometries + pooled cylinders (zero extra GLB fetches, zero per-frame allocations) and dispose cleanly on unmount.
- **Verification commands after build:**
  1. `node scripts/validate-guide-choreography.mjs` → must report `50/50 GUIDES PASS, 0 ERRORS`.
  2. `npm --prefix frontend run build` → must exit `0`.
  3. `node scripts/validate-all-machines.mjs` → confirm zero regressions on existing 10 machines.

### Alternatives
- **50 separate MongoDB `Procedure` documents:** rejected (`d1b`) — adds heavy DB migration risk, breaks offline viewer, duplicates node anchors.
- **Reusing only 12 existing props:** rejected (`d2b`) — causes awkward tool mismatches (e.g., seal ring kit for cooling fan).
- **Keeping `MobileARPage.jsx` static:** rejected — directly fails the user's request to see each problem's animated fix in AR.

### Trade-offs
- **Frontend bundle size:** adds ~20–25 KB (gzipped ~6 KB) for `guideChoreography.js` + 6 procedural prop builders — negligible compared to 3D GLBs and instant to load.
- **Maintained in two places (10 `STEP_CHOREOGRAPHY` + 50 `GUIDE_CHOREOGRAPHY`):** intentional so Unity's existing `step_choreography.json` contract stays 100% intact.

### What can't be undone
**Nothing:** purely additive frontend data + procedural props + UI wiring. Zero database migrations, zero destructive edits, zero external uploads, and full git revertability in one commit.

### What's still uncertain
- Visual positioning offsets of the 6 newly added props (`BeltTensionGauge` horizontal span, `FeelerGaugeSet` insertion depth, `UltrasonicCleanerWand` spray angle) should be spot-checked in the browser after `Ctrl+Shift+R` (no headless WebGL screenshotter inside the sandbox).

## Review record
- Self-reviewed across CEO/Eng/Design/DX angles against exact source (`troubleshootCatalogData.js`, `expandedTroubleshootData.js`, `stepChoreography.js`, `xrActionProps.js`, `FixesCatalogPage.jsx`, `MobileARPage.jsx`, `MaintenanceProcedurePage.jsx`, `machine3DConfig.js`).
- Second-model read unavailable in Windows sandbox (`gstack-autoplan run` uses Git Bash, which fails with `0xC0000022`).
