# Engineering Review: All-Part 3D Labels & Telemetry-Driven Failure Animations

**Date:** 2026-12-26  
**Target:** `InductionMotor3DViewer.jsx`, `machine3DConfig.js`, `MachineDetailsPage.jsx`, `MaintenanceProcedurePage.jsx`, `MobileARPage.jsx`, plus Unity parity (`MotorDigitalTwinController.cs`, `MotorComponentNode.cs`)  
**Status:** Pending decision approval (`D1`, `D2`, `D3`)

---

## 1. Skills Discovered & Reused (Already Installed — Zero New Downloads Needed)
Relevant skills already installed in `.agents/skills/`:
- **`threejs-labels`** — HTML/DOM projected overlays vs `CSS2DObject`, `pointer-events: none`, safe occlusion & cleanup (`mesh.traverse(c => c.element?.remove())`).
- **`threejs-animation`** — Frame-rate-independent delta motion, `THREE.Timer` (avoiding `clock.getDelta()` + `clock.getElapsedTime()` bug), GPU/procedural state blending.
- **`threejs-shaders`** — Thermal glow / pulsing emissive / subtle volumetric overlays (steam, smoke, oil/fluid leak particles) with zero heavy post-processing stalls.
- **`threejs-materials`** — Dynamic roughness/emissive/tint modulation without recreating textures or breaking PBR maps.
- **`threejs-performance`** — Reuse single `Points` / instanced particle buffer + direct DOM `transform: translate3d(...)` updates (0 React re-renders/frame).

*(Optional external skill if user later wants React Three Fiber / drei `<Html>` / `<Sparkles>`: not needed here because IndusXR uses vanilla Three.js `0.160.1`, where direct DOM projection + `THREE.Points` is lighter and matches existing `stepPins`.)*

---

## 2. Reality Check — What Exists Today
| Surface | Current State | Receipt |
|---|---|---|
| 3D Viewer | Shared by **3 pages**: `MachineDetailsPage`, `MaintenanceProcedurePage`, `MobileARPage` | `MachineDetailsPage.jsx:298`, `MaintenanceProcedurePage.jsx:431`, `MobileARPage.jsx:221` |
| Labels | Only numbered **step pins (`01`–`07`)** exist (only on `MaintenanceProcedurePage`). No **part name labels** on `MachineDetailsPage` or `MobileARPage` | `InductionMotor3DViewer.jsx:738-765` |
| Rotation | Single fixed `spinPivots` speed (`dt * 2.2 * item.speed`) regardless of RPM or fault state; **stops completely** when exploded or `anim !== 'RUN_NOMINAL_TEST'` | `InductionMotor3DViewer.jsx:610-614` |
| Fault Data | All **10 machines × 4 replay scenarios** (`NORMAL`, `OVERHEAT`, `BEARING_WEAR`, `OVERLOAD`) + **all 50 troubleshoot fault types** (`OVERHEATING`, `EXCESSIVE_VIBRATION`, `MECHANICAL_OVERLOAD`, `LEAKAGE`, `LOW_PERFORMANCE`, `CONTAMINATION`, `ELECTRICAL_FAULT`, `START_FAILURE`, `BEARING_WEAR`) already exist in backend | `benchmarkDatasets.js`, `telemetryEngine.js:30-108`, `troubleshootCatalogData.js` |
| Unity Parity | `MotorDigitalTwinController.cs` already drives RPM + basic fault shake, ready to mirror the same state enum (`RUNNING` / `OVERHEAT` / `VIBRATION` / `OVERLOAD` / `LEAKAGE` / `ELECTRICAL` / `FAILED`) | `MotorDigitalTwinController.cs:200-240` |

---

## 3. Architecture — Two Shapes Considered (Pick: Shape A)

### Shape A (Recommended): **Single Pure-State Simulation Driver Module** (`frontend/src/data/machineAnimations.js`)
- One deep module owns **ALL** state mapping:
  - Maps **live telemetry (`temperatureC`, `rpm`, `vibrationMmS`, `torqueNm` + machine thresholds) OR active `faultType` OR manual preview mode** → a clean normalized state descriptor:
    `{ mode, rpmFactor, thermalHeat, thermalPart, vibrationAmp, vibrationPart, overloadStrain, arcFlashPart, leakPart, leakColor, steamPart, cloggedPart, statusColor, statusLabel }`
  - Covers **all 10 machines × 70 parts** and **all 9 recorded fault types + `NORMAL` + `FAILED`**.
- One lightweight `PartEffectsRig` inside `InductionMotor3DViewer.jsx` executes those state parameters in the existing render loop using:
  1. **Coaxial speed scaling** (`rpm / ratedRpm`, surging/stuttering on overload, seized/coasting to 0 on `START_FAILURE` / `FAILED`).
  2. **Mechanical vibration & wobble** (high-frequency jitter on the specific faulted part — e.g., `Bearings`, `Impeller`, `PlanetGears`, `JournalBearings` — scaled by `vibrationMmS / vibrationMaxMmS`!).
  3. **Thermal heat-map emissive gradient** (amber → orange → crimson pulse on the overheating component — e.g., `CoolingFan`/`Stator`, `Aftercooler`, `PlatePack`, `CenterHousing` — driven by `temperatureC / temperatureMaxC`).
  4. **Electrical arc / spark flicker** (intermittent crisp cyan-white flash bursts on `TerminalBox`, `VoltageRegulator`, `RectifierBridge`, `Stator`).
  5. **Single pooled `THREE.Points` particle emitter** (reused across modes — **1 draw call total!**):
     - **Steam / heat shimmer wisps** rising on `OVERHEAT` / `OVERHEATING`
     - **Oil / water / air leak droplets** spraying from `MechanicalSeal`, `OilSeals`, `PlateGaskets`, `RodSeals`, `StemPacking`, `CompressorHousing` on `LEAKAGE`
     - **Dark particulate / smoke wisps** on `CONTAMINATION` / `FAILED`
  6. **Reciprocating / non-rotary motion** for machines without pure shaft spin:
     - `MACHINE-006` Hydraulic Cylinder: smooth piston rod extension/retraction stroke (jerks/drifts under `LEAKAGE` / `OVERLOAD`)
     - `MACHINE-008` Gate Valve: rising stem & wedge gate stroke (stalls/binds under `MECHANICAL_OVERLOAD`)
     - `MACHINE-005` Plate Heat Exchanger: animated translucent hot/cold water flow pulse (dims/slows on `OVERHEATING` / fouling)
- **All-Part Labels Overlay** (`showPartLabels` prop):
  - Driven directly from `machine.components` (exact real names + part numbers + live fault badge — single source of truth, zero duplicated strings!).
  - Reuses our proven **0-re-render DOM `translate3d` projection + 2D de-overlap solver + safe-inset clamping** (`pinSafeInsets`), with clickable pills that select the component directly and turn red/amber when faulted!
  - Optional leader dot anchored right on each component's 3D centroid + faint occlusion fade when behind solid housing (or full opacity in X-Ray / Exploded!).

### Shape B (Rejected): Separate per-machine animation components / R3F rewrite
- Rejected because duplicating 10 Three.js viewers or migrating to React Three Fiber bloats the diff, splits ownership of X-Ray/Explode/Labels, and introduces unnecessary dependencies.

```
Backend (live telemetry + thresholds + active faults)
   │  Socket.IO / GET /api/telemetry/:id
   ▼
machineAnimations.js  (pure state resolver: NORMAL | OVERHEAT | BEARING_WEAR |
   │                   OVERLOAD | LEAKAGE | ELECTRICAL_FAULT | START_FAILURE |
   │                   LOW_PERFORMANCE | CONTAMINATION | FAILED)
   ▼
InductionMotor3DViewer.jsx
   ├── spinPivots + linear/flow actuators (RPM-scaled + reciprocating strokes)
   ├── PartEffectsRig (thermal emissive + per-part vibration + arc flash + 1-draw-call Points)
   └── PartLabelsOverlay (all 7 part names + fault dot, 2D de-overlap, click-to-select)
```

---

## 4. Exact Fault-to-Animation Matrix (All 10 Machines)
| Recorded State / Fault Type | Primary Visual Animation | Affected Parts (per machine) |
|---|---|---|
| `NORMAL` / `RUNNING` | Smooth RPM-scaled rotation, piston/flow cycle, cool green status | Rotating shafts/wheels/gears/impellers, PHE channels |
| `OVERHEAT` / `OVERHEATING` | Thermal amber→crimson glow + rising steam/heat particles + fan drag | `CoolingFan`/`Stator`, `VoluteCasing`, `Aftercooler`, `OilSumpBreather`, `PlatePack`, `GearPump`, `HousingCover`, `BonnetGasket`, `StatorWindings`, `CenterHousing` |
| `BEARING_WEAR` / `EXCESSIVE_VIBRATION` | High-freq axial/radial shake scaled to `vibrationMmS` + orange-red pulse | `Bearings`, `Impeller`, `ScrewRotors`, `HelicalBullGear`/`TaperedBearings`, `PortConnections`, `CylinderBarrel`, `PlanetGears`/`CarrierBearings`, `ValveBody`, `AltBearings`, `JournalBearings` |
| `OVERLOAD` / `MECHANICAL_OVERLOAD` | Strained low-RPM torque pulse + amber heat rise + motor stutter | `Shaft`, `PumpShaft`, `DriveMotor`, `OutputShaft`, `TieBolts`, `DirectionalValve`, `PlanetCarrier`, `ValveStem`, `CoolingPulley`, `CompressorWheel` |
| `LEAKAGE` | Pooled droplet/spray particle stream + wet sheen pulse | `MechanicalSeal`, `OilSeals`, `PlateGaskets`, `RodSeals`, `StemPacking`, `CompressorHousing` |
| `ELECTRICAL_FAULT` | Intermittent crisp cyan-white arc-flash bursts + warning flicker | `TerminalBox`, `VoltageRegulator` |
| `START_FAILURE` | Rotor attempts micro-jerk and stalls at 0 RPM + red fault strobe | `Stator`, `RectifierBridge` |
| `LOW_PERFORMANCE` | Sluggish reduced RPM (~55%) + dim flow / starved intake | `SuctionFlange`, `IntakeFilter`, `CarryingBar`, `PistonAssembly`, `WedgeGate`, `WastegateActuator` |
| `CONTAMINATION` | Dark oil/soot particle drift + murky tint pulse | `OilSeparatorTank` |
| `FAILED` / `CRITICAL` | Coast-down stop (0 RPM) + heavy crimson fault strobe + dark smoke wisps | Whole assembly + primary faulted component |

---

## 5. Edge Cases & Performance Safeguards
1. **Zero per-frame React re-renders:** all label positions, particle buffers, emissive pulses, and vibration offsets update imperatively inside `setAnimationLoop`.
2. **One draw call for particles:** single `THREE.Points(max=180)` buffer recycled per frame; hidden when mode is `NORMAL`.
3. **No interference with `Explode` or `X-Ray`:** vibration offsets layer *on top of* `node.basePos + offset * explodeFactor` (never mutating `basePos`), and thermal/arc emissive gracefully yields to `isHighlighted` selection pulse.
4. **Reduced motion (`prefers-reduced-motion`):** clamps high-frequency camera/mesh jitter to gentle emissive indicators only.
5. **Cleanup on unmount / machine switch:** disposes particle `BufferGeometry` + `PointsMaterial` + removes DOM label elements cleanly (following `threejs-labels` rule).
6. **Non-rotary machines (`005` PHE, `008` Gate Valve):** never divide by `ratedRpm === 0` (`ratedRpm || 1500` guard).
7. **Live telemetry disconnect / missing faults:** falls back cleanly to `machine.status` (`OPERATIONAL` → `RUNNING`, `WARNING` → `OVERHEAT`/`VIBRATION`, `FAULT`/`FAILED` → `FAILED`) or manual preview button.

---

## 6. Test & Verification Plan
- Pure unit check on `machineAnimations.js`: verify all 10 machines × all 10 fault/running states produce finite numeric bounds (`NaN`-free, zero divide-by-zero when `ratedRpm = 0`).
- Verify `MachineDetailsPage`, `MaintenanceProcedurePage`, and `MobileARPage` all render cleanly with `Labels` toggle and `State / Fault Preview` selector (`vite build`).
- Verify Unity C# `MotorDigitalTwinController.cs` parity compiles cleanly (delimiter + signature check; Editor compile verified on open).

---

## 7. Decisions Needed Before Implementing
- **D1 — Label placement & default visibility:**
  - `A) (Recommended)` Show a **`Labels` toggle button** in the viewer toolbar across **all 3 pages** (`MachineDetailsPage`, `MaintenanceProcedurePage`, `MobileARPage`), **ON by default** on `MachineDetailsPage` (compact non-overlapping part-name pills + fault dot, click-to-select) and **OFF by default** inside `MaintenanceProcedurePage` (where numbered `01`–`07` pins are already ON by default so it stays uncluttered — toggleable anytime!).
  - `B)` Always ON by default on all 3 pages (higher clutter on `MaintenanceProcedurePage` alongside step pins).
- **D2 — Animation state control:**
  - `A) (Recommended)` **Auto-drive from live backend telemetry & active faults** (Socket.IO / latest reading thresholds) **AND** add a compact **`Simulation / State Preview` pill bar** right inside `MachineDetailsPage` (and fault pages) so users can preview `Running`, `Failed`, plus **every machine-specific fault type** (all 5 troubleshoot faults + 3 replay scenarios) instantly with one click!
  - `B)` Live telemetry only (no manual preview buttons — harder to demo `LEAKAGE`, `ELECTRICAL_FAULT`, or `START_FAILURE` during reviews).
- **D3 — Scope of particle & actuator effects:**
  - `A) (Recommended)` **Full package:** pooled 1-draw-call particles (steam/smoke/leaks) + arc flash + per-part vibration + thermal glow + **non-rotary motion** (hydraulic piston stroke on `MACHINE-006`, gate valve wedge stroke on `MACHINE-008`, fluid pulse on `MACHINE-005`) + Unity state enum parity.
  - `B)` Core Web animations only (RPM + thermal glow + vibration + particles; skip non-rotary strokes and Unity parity for now).
