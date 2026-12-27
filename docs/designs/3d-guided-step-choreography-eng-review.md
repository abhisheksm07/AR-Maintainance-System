# Engineering Review: Interactive 3D Step-by-Step Guided Maintenance Choreography

**Date:** 2026-12-26  
**Scope:** All **10 machines (`MACHINE-001`–`MACHINE-010`)**, all **10 procedures (47 total steps)**, reusable **12-prop XR Tool & Safety Kit**, **part-level GLB animation timelines**, **directional ghost arrows**, and **playback controls** (Play / Pause / Replay / Scrub) — plus Unity parity contract.  
**Status:** Pending decision approval (`D1`, `D2`, `D3`)

---

## 1. Reality Check — What We Have vs What's Missing

| Layer | Already Present (Reuse!) | Missing (Build!) |
|---|---|---|
| Machine CAD Parts | **650 named sub-meshes across 10 GLBs** — real bolts (`cover bolt 1..8`, `end shield bolt 1..8`, `casing joint bolt 1..4`, `housing bolt 1..12`), covers, lids, shields, fans, seals, gaskets, shafts, rotors, gears, bearings, pistons, valves, wheels, oil, terminal blocks, cable glands | **~12 external interactive props** not inside Engine-X CAD exports (MCC breaker + **fuse cartridge**, LOTO padlock/tag, multimeter probes, IR thermometer, torque socket/wrench, 2-jaw puller, air nozzle/brush, pressure gauge, seal extractor + fresh replacement ring, dial indicator, oil drain/fill spout, laser alignment/borescope probe) |
| Procedure Steps | **10 procedures / 47 steps** in `machineCatalogData.js` & `overheatProcedureData.js` | Currently reuse only **7 motor-named trigger strings** (`OPEN_TERMINAL_BOX`, `HIGHLIGHT_COOLING_FAN`, `REMOVE_COOLING_FAN`, etc.) across all 10 machines — no real sequential action timelines |
| Viewer Controls | `X-Ray`, `Explode`, `Pins (01..07)`, `Labels`, `Simulate`, `Camera AR`, `Fullscreen` | **Step Action Playback bar** (`Play/Pause`, `Replay`, `0.5x/1x/2x`, scrub progress bar `0→100%`, beat caption like *"Beat 2/4: Unscrewing 4× Terminal Box bolts..."*) + **3D directional pull/rotate guide arrows** |
| Unity Parity | `MotorDigitalTwinController.cs`, `IndusXRBootstrapper.cs`, `SampleScene` | Same JSON action-beat schema so Unity `Coroutine` / `Animator` mirrors step beats (`PLAY`/`REPLAY`/`ISOLATE`/`REMOVE`/`REPLACE`/`TORQUE`/`TEST`) |

---

## 2. Architecture — Single Data-Driven Choreography Engine

### Shape A (Recommended): **Declarative Beat Timeline Engine + Reusable 12-Prop XR Kit**
Instead of hardcoding 47 custom Three.js animations, build **3 small, cohesive modules**:

1. **`frontend/src/data/xrActionProps.js`** — Procedural, PBR-material Three.js factory creating all **12 reusable XR tools & safety props** (zero large extra GLBs, instant load, crisp CAD look, works offline in Web, Mobile AR & Unity):
   - `BreakerUnit` (wall/side-mounted MCC 415V isolator box + animated **red/green flip lever** + **removable cylindrical fuse cartridge** that swaps blown dark → fresh silver/green!)
   - `LotoPadlock` (safety red shackle padlock + yellow/red `DANGER` tag that slides onto breaker lever or valve handwheel)
   - `Multimeter` (yellow CAT IV meter + dual probes touching lugs; dynamic canvas screen flips `415 V AC` → `0.0 V AC`!)
   - `IrThermometer` (gun + pulsing laser dot sweeping hot surfaces)
   - `TorqueWrench` (ratchet/socket orbiting bolts in star pattern + green torque-confirmed ring flash)
   - `BearingPuller` (2-jaw puller clamping fan/bearing/impeller and drawing it off-axis)
   - `AirNozzle` (wand + crisp air/dust puff particle stream sweeping fins/plates/aftercooler)
   - `PressureGauge` (dial gauge with animated needle dropping `8.0 → 0.0 bar` + depressurization hiss)
   - `SealSwapKit` (hook removing worn dark seal/gasket/packing + glowing emerald replacement sliding cleanly home)
   - `DialIndicator` (plunger gauge touching gears/shaft/turbo wheel + animated needle sweep)
   - `OilServiceKit` (drain pan below sump + golden oil bottle/spout pouring fresh oil in)
   - `DiagnosticProbe` (laser shaft alignment emitter / borescope camera wand)
   - **Bonus:** `GuideArrow3D` (translucent glowing linear **pull/push arrow** and curved **rotate/unscrew ring arrow** anchored directly to the active mesh!).

2. **`frontend/src/data/stepChoreography.js`** — Pure declarative beat timeline for **every single step of all 10 machines (47 steps total)** using reusable atomic primitives:
   ```js
   {
     beat: 1,
     caption: 'Switch 415V MCC isolator breaker to OFF',
     tStart: 0.0, tEnd: 0.30,
     prop: { type: 'BreakerUnit', anchor: 'side', action: 'FLIP_OFF' },
     arrows: [{ target: 'TerminalBox', kind: 'PULL_Y' }]
   },
   {
     beat: 2,
     caption: 'Apply LOTO padlock & danger tag',
     tStart: 0.30, tEnd: 0.50,
     prop: { type: 'LotoPadlock', attachTo: 'BreakerUnit.lever', action: 'CLAMP' }
   },
   {
     beat: 3,
     caption: 'Swap blown phase fuse & unscrew Terminal Box lid',
     tStart: 0.50, tEnd: 0.80,
     meshMoves: [
       { match: 'terminal box lid', offset: [0, 0.55, 0], spin: 0 }
     ],
     prop: { type: 'BreakerUnit', action: 'SWAP_FUSE' }
   },
   {
     beat: 4,
     caption: 'Verify 0.0 V AC across U1 / V1 / W1 lugs',
     tStart: 0.80, tEnd: 1.0,
     prop: { type: 'Multimeter', target: 'TerminalBox', reading: '415V → 0.0V' }
   }
   ```
   Supported atomic actions: `MOVE_MESH`, `SPIN_UNBOLT` (translates + rotates real CAD bolts sequentially!), `HIDE_WORN_SHOW_NEW` (swaps worn dark part → bright emerald fresh part!), `FLIP_BREAKER`, `SWAP_FUSE`, `CLAMP_LOTO`, `PROBE_READ`, `TORQUE_STAR`, `PULL_OFF_AXIS`, `SWEEP_CLEAN`, `BLEED_PRESSURE`, `OIL_DRAIN_FILL`, `LASER_ALIGN`, `RUN_TEST`.

3. **Playback Controller inside `InductionMotor3DViewer.jsx` + Compact Action Bar in `MaintenanceProcedurePage.jsx`**
   - Pure imperative `timelineTime` (`0.0 → 1.0`) driven inside the existing `setAnimationLoop` (**0 React re-renders per frame**; beat caption updates only on beat change!).
   - User-controlled **Play / Pause / Replay / Speed (`0.5×`, `1×`, `2×`) / Scrub slider**.
   - **Auto-resets cleanly** when switching steps, and **never mutates `basePos`** (stacks cleanly with `X-Ray`, `Explode`, `Pins`, `Labels`, and `Camera AR`).

### Shape B (Rejected): Pre-baked external Blender `.glb` animation clips per step
- Rejected because 47 separate Blender animations multiply asset downloads by ~50–100 MB, lock every step to one rigid camera/part order, and break if any mesh name changes. Declarative timelines reuse the **exact 10 GLBs already on disk** with tiny JSON payloads (<25 KB).

```
Step selected (01..07)
   │
   ▼
stepChoreography.js  ──► Beat Timeline (t ∈ [0,1]) for exact machine + step
   │
   ├──► GLB Sub-Meshes (actual bolts unscrew, lids lift, shields/fans/rotors slide out,
   │                    worn seals/gaskets turn dark → swap to emerald new part)
   ├──► xrActionProps.js (12 reusable props: Breaker+Fuse, LOTO Lock, Multimeter,
   │                      Torque Wrench, Puller, Air Nozzle, Gauge, Oil Kit, etc.)
   └──► GuideArrow3D (animated linear pull / curved unscrew arrows)
          │
          ▼
Compact Playback Bar: [▶ Play / ❚❚ Pause] [↻ Replay] [0.5x | 1x | 2x] [───●───] Beat 2/4
```

---

## 3. Complete Part-by-Part & Fix-by-Fix Choreography Plan (All 10 Machines)

### `MACHINE-001` — Electric Induction Motor (`PROC-MTR-OVERHEAT-01`, 7 steps)
- **S1 [LOTO] Power Isolation & Fuse/LOTO Verification:** `BreakerUnit` flips lever `ON → OFF` → blown dark fuse pops out & fresh fuse slides in → `LotoPadlock` clamps handle → `terminal box lid` unscrews & lifts → `Multimeter` probes touch lugs (`415V → 0.0V`).
- **S2 Cooling Fan & Cowl Airflow Inspection:** `IrThermometer` laser sweeps `Motor frame` fins → camera angles rear → `fan cover` highlights with dust puff warning.
- **S3 Cooling Fan Cowl & Impeller Removal:** 4× `end shield bolt` spin & back out (`SPIN_UNBOLT`) → `fan cover` slides back `-X` → `BearingPuller` clamps `cooling fan` and slides it cleanly off the shaft.
- **S4 Internal Stator, Rotor & Bearing Inspection:** `Motor frame` turns X-Ray glass → `DE end shield` + `NDE end shield` pull apart → `rotor core` & `motor shaft` slide out → `DialIndicator` / glow highlights `stator coils` + `DE/NDE bearings`.
- **S5 Cleaning Fins / Replacing Fan:** `AirNozzle` sweeps across fin ribs (blowing grey dust puffs away) → worn fan fades out, fresh emerald fan slides cleanly onto shaft.
- **S6 Reassembly & Torque Verification:** Reverse assembly (`rotor` → `end shields` → `fan` → `fan cover`) → `TorqueWrench` visits `end shield bolt 1..8` in a star pattern flashing green torque-OK rings.
- **S7 [LOTO] Controlled Test Run:** `LotoPadlock` unlocks → `BreakerUnit` flips `OFF → ON` → smooth RPM spin-up → `IrThermometer` verifies stable green temp.

### `MACHINE-002` — Centrifugal Process Pump (`PROC-PMP-CAVITATION-01`, 7 steps)
- **S1 [LOTO] Electrical LOTO & Valve Isolation:** `BreakerUnit` OFF + `LotoPadlock` → `PressureGauge` drops `6.5 → 0.0 bar` with brief vent puff.
- **S2 Suction Strainer Inspection:** `suction flange` slides forward `+X` with ghost arrow revealing impeller eye; `AirNozzle` clears strainer debris.
- **S3 Coupling Guard & Spacer Disassembly:** `coupling guard` lifts up → `TorqueWrench` unscrews `motor mounting bolt 1..4` → `flexible coupling` pulls apart.
- **S4 Impeller & Seal Inspection:** `casing joint bolt 1..4` unscrew → `volute casing` pulls away → `impeller` slides out exposing `mechanical seal` (pitting pulse highlight).
- **S5 Bearing Oil & Seal Cartridge Swap:** `OilServiceKit` drains/refills bearing housing → `SealSwapKit` pulls worn dark `mechanical seal` & slides fresh emerald ring in.
- **S6 Laser Shaft Alignment & Guard Reinstall:** `DiagnosticProbe` projects green dual-laser line across pump-to-motor coupling (`±0.02 mm` aligned!) → `coupling guard` lowers & bolts torque green.
- **S7 [LOTO] Priming & Run Verification:** `BreakerUnit` ON → smooth impeller/shaft spin + blue coolant shimmer + `PressureGauge` rises steady.

### `MACHINE-003` — Rotary Screw / Air Compressor (`PROC-CMP-OVERPRESSURE-01`, 7 steps)
- **S1 [LOTO] LOTO & Vessel Depressurization:** `BreakerUnit` OFF + `LotoPadlock` → `PressureGauge` drops `8.5 → 0.0 bar` with blowdown air puff on `air receiver`.
- **S2 Intake Filter Inspection:** `intake air filter` lifts up → dark clogged filter swaps to clean fresh filter with `AirNozzle` dust puff.
- **S3 Aftercooler Core Cleaning:** `AirNozzle` sweeps across `intercooler` / `aftercooler` tubes clearing dust plumes.
- **S4 Oil Separator Inspection:** `air receiver` / separator lid lifts in X-Ray → worn separator ring swaps to clean emerald element.
- **S5 Oil Drain, Filter & Refill:** `OilServiceKit` drains dark oil below crankcase → pours golden fresh oil to sight-glass line.
- **S6 Motor & Rotors Coupling Check:** `belt guard` slides off → `TorqueWrench` checks `motor pulley` & `flywheel` tension/alignment.
- **S7 [LOTO] Load Test & Temp Check:** `LotoPadlock` off → `BreakerUnit` ON → flywheel + pulley spin smoothly → `IrThermometer` checks cool discharge.

### `MACHINE-004` — Helical Gearbox Assembly (`PROC-GBX-WEAR-01`, 7 steps)
- **S1 [LOTO] Drive LOTO & Brake Lock:** `BreakerUnit` OFF + `LotoPadlock` clamped.
- **S2 Oil Level, Drain Plug & Breather Check:** `magnetic drain plug` unscrews → `OilServiceKit` samples oil; `breather` lifts cleanly.
- **S3 Inspection Cover Removal:** `cover bolt 1..8` unscrew sequentially → `inspection cover` lifts up → `DiagnosticProbe` borescope enters gear bay.
- **S4 Bull Gear & Pinion Tooth Check:** `upper housing` turns X-Ray glass → `DialIndicator` checks backlash across `stage-1 gear` / `output gear` teeth.
- **S5 Bearings & Oil Seal Swap:** `bearing cover 1..4` slide out → `BearingPuller` draws `tapered bearings` & `SealSwapKit` swaps worn `oil seal` → fresh emerald rings slide in.
- **S6 EP Oil Refill & Hatch Torque:** `OilServiceKit` refills golden oil → `inspection cover` lowers → `TorqueWrench` torques `cover bolt 1..8` star pattern.
- **S7 [LOTO] Load Run Sign-Off:** `BreakerUnit` ON → all 3 shafts counter-rotate at true gear ratio (`1.2 : -0.3 : 0.075`) + `IrThermometer` green check.

### `MACHINE-005` — Plate Heat Exchanger (`PROC-PHE-FOULING-01`, 4 steps)
- **S1 [LOTO] Isolate Hot/Cold Loops:** `LotoPadlock` tags `port connections` → `PressureGauge` bleeds `6.0 → 0.0 bar` (red/blue flow channels pause).
- **S2 Measure Pack Dimension A & Tie Bolts:** `DialIndicator` / gauge measures plate-pack span → `tightening bolt`s highlight & rotate to loosen evenly.
- **S3 Open Pack & Clean Plates:** `pressure plate` slides cleanly right → 41 `heat transfer plate`s fan out accordion-style → `AirNozzle` / brush sweeps scale off plates.
- **S4 [LOTO] Swap EPDM Gaskets & Re-Torque:** `SealSwapKit` swaps dark worn gaskets → fresh emerald gaskets snap onto plates → plates compress closed → `TorqueWrench` evenly tightens tie bolts → hot/cold flow pulses resume.

### `MACHINE-006` — Hydraulic Cylinder & Pump (`PROC-HYD-SEAL-01`, 3 steps)
- **S1 [LOTO] Bleed Hydraulic Pressure:** `BreakerUnit` OFF + `LotoPadlock` → `directional valve` spool shifts → `PressureGauge` drops `160 → 0 bar` with brief hiss.
- **S2 Inspect Chrome Rod & Wiper Seal:** `piston rod` extends cleanly outward → `IrThermometer` / `DialIndicator` checks surface scoring & rod gland.
- **S3 [LOTO] Swap Seal Kit & Bleed Air:** `rod gland` slides forward → `SealSwapKit` replaces worn dark seal with emerald ring → closes back → smooth hydraulic stroke resumes + air-bleed puff.

### `MACHINE-007` — Planetary Gearbox (`PROC-PLG-OVERHAUL-01`, 3 steps)
- **S1 [LOTO] Drive LOTO & Lock Load:** `BreakerUnit` OFF + `LotoPadlock` clamped on input housing.
- **S2 Oil Sample & Sun/Planet Tooth Check:** `housing bolt`s unscrew → `input housing` slides `-Z` → `OilServiceKit` samples oil → `DialIndicator` checks `sun gear` & `planet gears` mesh.
- **S3 [LOTO] Seal Verification & Load Run:** `SealSwapKit` checks `oil seal` → housing closes & `TorqueWrench` torques bolts → `BreakerUnit` ON → coaxial `Z`-axis sun & carrier spin smoothly.

### `MACHINE-008` — OS&Y Rising-Stem Gate Valve (`PROC-VLV-PACKING-01`, 3 steps)
- **S1 [LOTO] Isolate Header & Backseat:** `LotoPadlock` clamps `handwheel` → `PressureGauge` drops `10 → 0 bar` → `handwheel` rotates lifting `stem` & `wedge`.
- **S2 Repack Graphite Stem Rings:** `gland nut`s unscrew → `gland follower` lifts → `SealSwapKit` extracts worn dark `packing ring 1..5`, slides fresh green rings in, and greases ACME stem threads.
- **S3 [LOTO] Bonnet & Stuffing-Box Leak Test:** `TorqueWrench` tightens `gland nut`s → `LotoPadlock` releases → `handwheel` cycles wedge smoothly + green leak-check ring.

### `MACHINE-009` — Brushless Synchronous Alternator (`PROC-ALT-AVR-01`, 3 steps)
- **S1 [LOTO] Isolate Controller & DG:** `BreakerUnit` OFF + blown fuse swap option + `LotoPadlock` → `terminal box lid` lifts → `Multimeter` verifies `0.0 V AC`.
- **S2 Test Rectifier Diodes & AVR:** `terminal box` turns X-Ray → `Multimeter` probes touch `rectifier` / `AVR` terminals (dynamic LCD `OK` readout) → worn regulator highlight/swap.
- **S3 [LOTO] No-Load Voltage Build-Up:** Lid closes + `TorqueWrench` secures → `BreakerUnit` ON → `claw rotor` & `cooling fan` spin up → `Multimeter` reads steady `415 V / 50 Hz`.

### `MACHINE-010` — Turbocharger (`PROC-TRB-INSPECT-01`, 3 steps)
- **S1 [LOTO] Engine LOTO & Cool-Down:** `BreakerUnit` OFF + `LotoPadlock` → `IrThermometer` sweeps `turbine housing` (`240 °C → 42 °C` safe cool-down).
- **S2 Wheel, Radial & Axial Shaft Play:** `compressor housing` bolts unscrew & pull `-X` → `DialIndicator` touches `compressor wheel` hub checking axial/radial play.
- **S3 [LOTO] Oil Drain, Wastegate & Boost Test:** `OilServiceKit` checks oil drain → `PressureGauge` actuates `wastegate actuator` rod stroke → smooth high-speed wheel spin.

---

## 4. Edge Cases & Performance Safeguards
- **Zero duplicate assets:** all 12 props are lightweight procedural Three.js groups built once and recycled across steps (no network fetches, instant offline AR).
- **Zero mutation of `basePos`:** choreography offsets layer additively on top of `explodeNodes` + `vibration` offsets so switching steps or clicking `Reset` / `Assemble` never leaves drifting parts.
- **Star-pattern bolting:** uses real GLB bolts (`cover bolt 1..8`, `end shield bolt 1..8`, `casing joint bolt 1..4`, etc.) — falls back cleanly if a machine lacks individually named bolts.
- **Reduced motion (`prefers-reduced-motion`):** jumps directly to each beat's end pose (static instructional diagram + arrow) without fast spinning or flashing.
- **Cleanup on unmount / step change:** disposes temporary prop geometries/materials and canvas LCD textures (`Multimeter`, `PressureGauge`).

---

## 5. Missing Hardware Note — Any Missing CAD Parts?
You **already have enough real CAD parts** for all 10 machines (650 meshes!). The **only** parts missing from Engine-X GLBs are the **12 external technician tools & safety props** listed in Section 2 (`BreakerUnit` w/ removable **fuse**, `LotoPadlock`, `Multimeter`, `IrThermometer`, `TorqueWrench`, `BearingPuller`, `AirNozzle`, `PressureGauge`, `SealSwapKit`, `DialIndicator`, `OilServiceKit`, `DiagnosticProbe`) — which we build procedurally as reusable PBR 3D props inside `xrActionProps.js`.

---

## 6. Decisions Needed Before Implementing
- **D1 — Scope & rollout order:**
  - `A) (Recommended)` Build the **full reusable engine + all 12 XR tool props + all 10 machines (47 steps!)** in one clean pass (`xrActionProps.js` + `stepChoreography.js` + playback bar in `MaintenanceProcedurePage.jsx` + viewer execution).
  - `B)` Pilot **only `MACHINE-001` (7 steps)** first, validate visually in browser, then expand to `002`–`010`.
- **D2 — Playback behavior when a technician clicks a step:**
  - `A) (Recommended)` **Auto-play once** smoothly (`~4–6 s` per step), hold cleanly at the finished instructional pose so they can orbit & inspect, with **`Play / Pause / Replay / Speed (0.5×–2×) / Scrub`** bar right below the stage pill.
  - `B)` Loop continuously until paused.
- **D3 — Unity parity scope:**
  - `A) (Recommended)` Export `step_choreography.json` via `scripts/sync-machines-to-unity.mjs` + add a clean `StepChoreographyPlayer.cs` in Unity matching the exact same beat schema (no external packages).
  - `B)` Web Three.js first; add Unity playback player in a follow-up pass.
