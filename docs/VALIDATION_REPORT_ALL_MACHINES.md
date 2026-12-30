# IndusXR Fleet Validation Report — All 10 Machines, Animations & Fixes

**Generated:** 2026-12-29T17:27:54.612Z  
**Validator:** `scripts/validate-all-machines.mjs`  
**Overall Result:** **15 ERROR(S) FOUND** (15 errors, 0 warnings)

---

## Fleet Summary Matrix

| ID | Machine | GLB Size | UVs | Tex | Parts | Shells/Solid | Explode Gap | Anim Modes | Steps (Beats) | Fix Guides | Unity | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `MACHINE-001` | 3-Phase Electric Induction Motor (15 kW) | 12.78 MB | `40/40` | `27` | `7/7` | `12/27` | 0.68→2.38 m | `11/11` | `7/7` (18b) | `5/5` | NO | **FAIL** |
| `MACHINE-002` | Centrifugal Process Pump (22 kW) | 7.46 MB | `31/31` | `21` | `7/7` | `6/24` | 0.71→2.05 m | `11/11` | `7/7` (14b) | `5/5` | NO | **FAIL** |
| `MACHINE-003` | Rotary Screw Air Compressor (75 kW) | 10.91 MB | `60/62` | `24` | `7/7` | `7/49` | 0.66→1.87 m | `11/11` | `7/7` (13b) | `5/5` | NO | **FAIL** |
| `MACHINE-004` | Industrial Helical Gearbox Assembly (37 kW) | 11.01 MB | `49/51` | `24` | `7/7` | `11/39` | 0.50→1.89 m | `11/11` | `7/7` (14b) | `5/5` | NO | **FAIL** |
| `MACHINE-005` | Gasketed Plate Heat Exchanger (PHE-41) | 16.39 MB | `121/201` | `30` | `7/7` | `3/197` | 0.73→2.13 m | `11/11` | `4/4` (9b) | `5/5` | NO | **FAIL** |
| `MACHINE-006` | Hydraulic Actuator Cylinder & Gear Pump Unit | 8.45 MB | `39/40` | `24` | `7/7` | `5/34` | 0.81→2.22 m | `11/11` | `3/3` (7b) | `5/5` | NO | **FAIL** |
| `MACHINE-007` | Planetary Gearbox Reducer (5:1 Ratio) | 9.15 MB | `54/55` | `21` | `7/7` | `15/40` | 0.33→1.66 m | `11/11` | `3/3` (6b) | `5/5` | NO | **FAIL** |
| `MACHINE-008` | OS&Y Rising-Stem Gate Valve (NPS 4 / CL150) | 10.07 MB | `48/48` | `27` | `7/7` | `2/45` | 0.70→1.66 m | `11/11` | `3/3` (6b) | `5/5` | NO | **FAIL** |
| `MACHINE-009` | 3-Phase Brushless Synchronous Alternator | 9.87 MB | `57/57` | `33` | `7/7` | `5/51` | 1.06→3.19 m | `11/11` | `3/3` (7b) | `5/5` | NO | **FAIL** |
| `MACHINE-010` | Journal-Bearing Turbocharger (Ø60 mm) | 13.11 MB | `65/65` | `27` | `7/7` | `3/61` | 0.57→2.05 m | `11/11` | `3/3` (6b) | `5/5` | NO | **FAIL** |


## Findings
- MACHINE-001: Unity GLB missing or size mismatch
- MACHINE-002: Unity GLB missing or size mismatch
- MACHINE-003: Missing UVs: 60/62
- MACHINE-003: Unity GLB missing or size mismatch
- MACHINE-004: Missing UVs: 49/51
- MACHINE-004: Unity GLB missing or size mismatch
- MACHINE-005: Missing UVs: 121/201
- MACHINE-005: Unity GLB missing or size mismatch
- MACHINE-006: Missing UVs: 39/40
- MACHINE-006: Unity GLB missing or size mismatch
- MACHINE-007: Missing UVs: 54/55
- MACHINE-007: Unity GLB missing or size mismatch
- MACHINE-008: Unity GLB missing or size mismatch
- MACHINE-009: Unity GLB missing or size mismatch
- MACHINE-010: Unity GLB missing or size mismatch


---

## Per-Machine Validation Breakdown

### MACHINE-001 — 3-Phase Electric Induction Motor (15 kW) (`PROC-MTR-OVERHEAT-01`)
- **Status:** **FAIL** | **Model:** `electric_induction_motor.glb` (12.78 MB) | **Axis:** `X` | **Meshes:** 40 (12 X-Ray shells, 27 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.68 m → 2.38 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Unity GLB missing or size mismatch

**Guided Procedure Steps (7/7 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `TerminalBox` | Power Isolation & Lockout/Tagout (LOTO) Verification | 4 | 10.4 s | BreakerUnit, LotoPadlock, Multimeter |
| S2 | — | `CoolingFan` | Cooling Fan & Cowl Airflow Inspection | 2 | 5.2 s | IrThermometer, AirNozzle |
| S3 | — | `CoolingFan` | Cooling Fan Cowl & Impeller Removal | 3 | 7.8 s | TorqueWrench, BearingPuller |
| S4 | — | `Stator` | Internal Stator, Rotor & Bearing Inspection | 2 | 5.5 s | DialIndicator |
| S5 | — | `MotorCasing` | Cleaning Cooling Fins or Replacing Damaged Fan | 2 | 5.2 s | AirNozzle, SealSwapKit |
| S6 | — | `Shaft` | Reassembly & Fastener Torque Verification | 2 | 5.2 s | TorqueWrench |
| S7 | YES | `Bearings` | Final Inspection & Controlled Test Run | 3 | 7.8 s | LotoPadlock, BreakerUnit, IrThermometer |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-MTR-OVERHEAT` | `OVERHEATING` | CRITICAL | `CoolingFan` | Motor Overheating & Blocked Cooling Airflow | PASS |
| `GUIDE-MTR-VIBRATION` | `EXCESSIVE_VIBRATION` | CRITICAL | `Bearings` | Bearing Wear & High Radial Vibration | PASS |
| `GUIDE-MTR-OVERLOAD` | `MECHANICAL_OVERLOAD` | WARNING | `Shaft` | Mechanical Overload & High Shaft Torque | PASS |
| `GUIDE-MTR-PHASE-IMBALANCE` | `ELECTRICAL_FAULT` | WARNING | `TerminalBox` | Phase Imbalance & Loose Terminal Connection | PASS |
| `GUIDE-MTR-NO-START` | `START_FAILURE` | CRITICAL | `Stator` | Motor Fails to Start / Trips Immediately | PASS |

---

### MACHINE-002 — Centrifugal Process Pump (22 kW) (`PROC-PMP-CAVITATION-01`)
- **Status:** **FAIL** | **Model:** `centrifugal_process_pump.glb` (7.46 MB) | **Axis:** `X` | **Meshes:** 31 (6 X-Ray shells, 24 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.71 m → 2.05 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Unity GLB missing or size mismatch

**Guided Procedure Steps (7/7 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `SuctionFlange` | Electrical LOTO & Suction/Discharge Valve Isolation | 2 | 5.5 s | BreakerUnit, PressureGauge |
| S2 | — | `SuctionFlange` | Suction Strainer & NPSH Blockage Inspection | 2 | 5.2 s | AirNozzle |
| S3 | — | `CouplingGuard` | Coupling Guard & Spacer Coupling Disassembly | 2 | 5.2 s | TorqueWrench |
| S4 | — | `Impeller` | Impeller Pitting & Mechanical Seal Inspection | 2 | 5.2 s | DialIndicator |
| S5 | — | `MechanicalSeal` | Bearing Housing Oil & Seal Cartridge Replacement | 2 | 5.2 s | OilServiceKit, SealSwapKit |
| S6 | — | `BearingHousing` | Laser Shaft Alignment & Coupling Guard Reinstall | 2 | 5.2 s | DiagnosticProbe, TorqueWrench |
| S7 | YES | `VoluteCasing` | Priming, Venting & Controlled Run Verification | 2 | 5.2 s | BreakerUnit, PressureGauge |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-PMP-CAVITATION` | `EXCESSIVE_VIBRATION` | CRITICAL | `Impeller` | Cavitation, Gravel Noise & Impeller Pitting | PASS |
| `GUIDE-PMP-SEAL-LEAK` | `LEAKAGE` | WARNING | `MechanicalSeal` | Mechanical Seal Leakage & Dripping Gland | PASS |
| `GUIDE-PMP-OVERHEAT` | `OVERHEATING` | CRITICAL | `VoluteCasing` | Volute Overheating / Dead-Head Operation | PASS |
| `GUIDE-PMP-LOW-FLOW` | `LOW_PERFORMANCE` | ADVISORY | `SuctionFlange` | Low Discharge Flow & Head Pressure | PASS |
| `GUIDE-PMP-OVERLOAD` | `MECHANICAL_OVERLOAD` | WARNING | `PumpShaft` | Shaft Misalignment & Torque Overload | PASS |

---

### MACHINE-003 — Rotary Screw Air Compressor (75 kW) (`PROC-CMP-OVERPRESSURE-01`)
- **Status:** **FAIL** | **Model:** `rotary_screw_compressor.glb` (10.91 MB) | **Axis:** `X` | **Meshes:** 62 (7 X-Ray shells, 49 solid, 6 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.66 m → 1.87 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Missing UVs: 60/62; Unity GLB missing or size mismatch

**Guided Procedure Steps (7/7 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `ControlPanel` | Electrical LOTO & Pressure Vessel Depressurization | 2 | 5.5 s | BreakerUnit, PressureGauge |
| S2 | — | `IntakeFilter` | Two-Stage Air Intake Filter Inspection | 2 | 5.2 s | AirNozzle |
| S3 | — | `Aftercooler` | Aftercooler Core & Cooling Airflow Cleaning | 1 | 4.5 s | AirNozzle |
| S4 | — | `OilSeparatorTank` | Oil Separator Element & Scavenge Line Inspection | 2 | 5.2 s | SealSwapKit |
| S5 | — | `AirendHousing` | Compressor Oil Drain, Filter & Refill | 2 | 5.2 s | OilServiceKit |
| S6 | — | `ScrewRotors` | Drive Motor & Screw Rotors Coupling Check | 2 | 5.2 s | TorqueWrench |
| S7 | YES | `DriveMotor` | Controlled Load Test & Discharge Temp Check | 2 | 5.2 s | BreakerUnit, IrThermometer |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-CMP-OVERHEAT` | `OVERHEATING` | CRITICAL | `Aftercooler` | High Discharge Temperature & Fouled Aftercooler | PASS |
| `GUIDE-CMP-VIBRATION` | `EXCESSIVE_VIBRATION` | CRITICAL | `ScrewRotors` | Compressor Knocking & Excessive Vibration | PASS |
| `GUIDE-CMP-LOW-PRESSURE` | `LOW_PERFORMANCE` | WARNING | `IntakeFilter` | Low Air Pressure & Restricted Intake Filter | PASS |
| `GUIDE-CMP-OIL-CARRYOVER` | `CONTAMINATION` | WARNING | `OilSeparatorTank` | Oil Carryover, Condensate & Separator Clog | PASS |
| `GUIDE-CMP-OVERLOAD` | `MECHANICAL_OVERLOAD` | WARNING | `DriveMotor` | Drive Motor Overload & Belt Slippage | PASS |

---

### MACHINE-004 — Industrial Helical Gearbox Assembly (37 kW) (`PROC-GBX-WEAR-01`)
- **Status:** **FAIL** | **Model:** `gearbox_assy.glb` (11.01 MB) | **Axis:** `X` | **Meshes:** 51 (11 X-Ray shells, 39 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.50 m → 1.89 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Missing UVs: 49/51; Unity GLB missing or size mismatch

**Guided Procedure Steps (7/7 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `GearboxHousing` | Conveyor Drive LOTO & Mechanical Brake Lock | 2 | 5.2 s | BreakerUnit, LotoPadlock |
| S2 | — | `OilSumpBreather` | Oil Level, Magnetic Drain Plug & Breather Check | 2 | 5.2 s | OilServiceKit |
| S3 | — | `GearboxHousing` | Inspection Cover Removal & Borescope Access | 2 | 5.2 s | TorqueWrench, DiagnosticProbe |
| S4 | — | `HelicalBullGear` | Helical Bull Gear & Input Pinion Tooth Contact Check | 2 | 5.2 s | DialIndicator |
| S5 | — | `TaperedBearings` | Tapered Bearings & Double-Lip Oil Seal Check | 2 | 5.2 s | BearingPuller, SealSwapKit |
| S6 | — | `OutputShaft` | EP Oil Refill & Inspection Hatch Torque | 2 | 5.2 s | OilServiceKit, TorqueWrench |
| S7 | YES | `InputPinion` | Controlled Load Run & Thermal/Vibration Sign-Off | 2 | 5.2 s | BreakerUnit, IrThermometer |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-GBX-OVERHEAT` | `OVERHEATING` | CRITICAL | `OilSumpBreather` | Oil Sump Overheating & Blocked Breather | PASS |
| `GUIDE-GBX-GEAR-WEAR` | `EXCESSIVE_VIBRATION` | CRITICAL | `HelicalBullGear` | Gear Tooth Pitting, Spalling & Vibration | PASS |
| `GUIDE-GBX-SEAL-LEAK` | `LEAKAGE` | WARNING | `OilSeals` | Double-Lip Shaft Oil Seal Weepage | PASS |
| `GUIDE-GBX-OVERLOAD` | `MECHANICAL_OVERLOAD` | WARNING | `OutputShaft` | Output Shaft Torque Overload / Jammed Conveyor | PASS |
| `GUIDE-GBX-BEARING-PLAY` | `BEARING_WEAR` | WARNING | `TaperedBearings` | Tapered Bearing Noise & Axial End-Play | PASS |

---

### MACHINE-005 — Gasketed Plate Heat Exchanger (PHE-41) (`PROC-PHE-FOULING-01`)
- **Status:** **FAIL** | **Model:** `plate_heat_exchanger.glb` (16.39 MB) | **Axis:** `X` | **Meshes:** 201 (3 X-Ray shells, 197 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.73 m → 2.13 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Missing UVs: 121/201; Unity GLB missing or size mismatch

**Guided Procedure Steps (4/4 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `PortConnections` | Isolate Hot/Cold Loops & Depressurize to 0.0 bar | 2 | 5.2 s | LotoPadlock, PressureGauge |
| S2 | — | `TieBolts` | Measure Pack Dimension A & Inspect Tie Bolts | 2 | 5.2 s | DialIndicator, TorqueWrench |
| S3 | — | `PlatePack` | Open Pack & Inspect Corrugated Plates for Fouling | 2 | 5.5 s | AirNozzle |
| S4 | YES | `PlateGaskets` | Replace Leaking EPDM Gaskets & Re-Torque Pack | 3 | 7.8 s | SealSwapKit, TorqueWrench, PressureGauge |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-PHE-FOULING` | `OVERHEATING` | CRITICAL | `PlatePack` | Plate Pack Scaling, Fouling & Reduced Cooling | PASS |
| `GUIDE-PHE-GASKET-LEAK` | `LEAKAGE` | WARNING | `PlateGaskets` | External Drip or Inter-Channel Gasket Bypass | PASS |
| `GUIDE-PHE-UNEVEN-PACK` | `MECHANICAL_OVERLOAD` | WARNING | `TieBolts` | Uneven Tie-Bolt Tension & Cocked Pressure Plate | PASS |
| `GUIDE-PHE-PORT-VIB` | `EXCESSIVE_VIBRATION` | ADVISORY | `PortConnections` | Pipe Strain & Port Flange Water Hammer | PASS |
| `GUIDE-PHE-CARRY-BAR` | `LOW_PERFORMANCE` | ADVISORY | `CarryingBar` | Plate Misalignment & Sticking Carrying Bar | PASS |

---

### MACHINE-006 — Hydraulic Actuator Cylinder & Gear Pump Unit (`PROC-HYD-SEAL-01`)
- **Status:** **FAIL** | **Model:** `hydraulic_cylinder.glb` (8.45 MB) | **Axis:** `Z` | **Meshes:** 40 (5 X-Ray shells, 34 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.81 m → 2.22 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Missing UVs: 39/40; Unity GLB missing or size mismatch

**Guided Procedure Steps (3/3 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `DirectionalValve` | LOTO, Lower Load & Bleed Hydraulic Pressure to 0 bar | 2 | 5.2 s | BreakerUnit, PressureGauge |
| S2 | — | `PistonRod` | Inspect Hard-Chrome Piston Rod & Wiper Seal | 2 | 5.2 s | DialIndicator |
| S3 | YES | `RodSeals` | Replace Piston / Rod Seal Kit & Bleed Trapped Air | 3 | 7.8 s | SealSwapKit, TorqueWrench, PressureGauge |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-HYD-ROD-LEAK` | `LEAKAGE` | CRITICAL | `RodSeals` | Rod Seal Blow-Out & External Oil Leak | PASS |
| `GUIDE-HYD-DRIFT` | `LOW_PERFORMANCE` | WARNING | `PistonAssembly` | Internal Piston Bypass & Cylinder Load Drift | PASS |
| `GUIDE-HYD-OVERHEAT` | `OVERHEATING` | CRITICAL | `GearPump` | Hydraulic Oil Overheating (> 68 °C) | PASS |
| `GUIDE-HYD-AERATION` | `EXCESSIVE_VIBRATION` | CRITICAL | `CylinderBarrel` | Oil Aeration, Cavitation & Jerky Stroke | PASS |
| `GUIDE-HYD-VALVE-STUCK` | `MECHANICAL_OVERLOAD` | WARNING | `DirectionalValve` | Directional Valve Sticking & Pressure Spike | PASS |

---

### MACHINE-007 — Planetary Gearbox Reducer (5:1 Ratio) (`PROC-PLG-OVERHAUL-01`)
- **Status:** **FAIL** | **Model:** `planetary_gearbox.glb` (9.15 MB) | **Axis:** `Z` | **Meshes:** 55 (15 X-Ray shells, 40 solid, 0 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.33 m → 1.66 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Missing UVs: 54/55; Unity GLB missing or size mismatch

**Guided Procedure Steps (3/3 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `HousingCover` | Drive LOTO & Lock High-Torque Load | 2 | 5.2 s | BreakerUnit, LotoPadlock |
| S2 | — | `PlanetGears` | Oil Sample, Magnetic Plug & Sun/Planet Tooth Check | 2 | 5.5 s | TorqueWrench, DialIndicator |
| S3 | YES | `SunGear` | Seal Verification, Oil Refill & Load Run Check | 2 | 5.2 s | OilServiceKit, TorqueWrench |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-PLG-OVERHEAT` | `OVERHEATING` | CRITICAL | `HousingCover` | Planetary Sump Overheating (> 84 °C) | PASS |
| `GUIDE-PLG-SUN-WEAR` | `EXCESSIVE_VIBRATION` | CRITICAL | `PlanetGears` | Sun & Planet Gear Mesh Wear / Vibration | PASS |
| `GUIDE-PLG-OVERLOAD` | `MECHANICAL_OVERLOAD` | WARNING | `PlanetCarrier` | Carrier Torque Overload (> 320 Nm) | PASS |
| `GUIDE-PLG-SEAL-LEAK` | `LEAKAGE` | WARNING | `OilSeals` | Cassette Oil Seal Leak & Dust Ingress | PASS |
| `GUIDE-PLG-BEARING` | `BEARING_WEAR` | WARNING | `CarrierBearings` | Planet Carrier Bearing Wear & Rumble | PASS |

---

### MACHINE-008 — OS&Y Rising-Stem Gate Valve (NPS 4 / CL150) (`PROC-VLV-PACKING-01`)
- **Status:** **FAIL** | **Model:** `gate_valve.glb` (10.07 MB) | **Axis:** `X` | **Meshes:** 48 (2 X-Ray shells, 45 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.70 m → 1.66 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Unity GLB missing or size mismatch

**Guided Procedure Steps (3/3 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `ValveBody` | Isolate Header Pressure & Confirm Safe Backseat / Drain | 2 | 5.2 s | LotoPadlock, PressureGauge |
| S2 | — | `StemPacking` | Repack Graphite Stem Rings & Grease ACME Threads | 2 | 5.5 s | TorqueWrench, SealSwapKit |
| S3 | YES | `WedgeGate` | Leak-Test Bonnet & Stuffing Box After Repressurizing | 2 | 5.2 s | TorqueWrench, PressureGauge |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-VLV-STEM-LEAK` | `LEAKAGE` | CRITICAL | `StemPacking` | Stuffing Box / Stem Packing Leak | PASS |
| `GUIDE-VLV-PASSING` | `LOW_PERFORMANCE` | WARNING | `WedgeGate` | Valve Seat Passing / Incomplete Shutoff | PASS |
| `GUIDE-VLV-STIFF-STEM` | `MECHANICAL_OVERLOAD` | WARNING | `ValveStem` | Stiff / Seized Handwheel & High Torque (> 85 Nm) | PASS |
| `GUIDE-VLV-BONNET-WEEP` | `OVERHEATING` | WARNING | `BonnetGasket` | Bolted Bonnet Gasket Weep & Thermal Stress | PASS |
| `GUIDE-VLV-VIBRATION` | `EXCESSIVE_VIBRATION` | ADVISORY | `ValveBody` | Wedge Chatter & Pipeline Flow Vibration | PASS |

---

### MACHINE-009 — 3-Phase Brushless Synchronous Alternator (`PROC-ALT-AVR-01`)
- **Status:** **FAIL** | **Model:** `synchronous_alternator.glb` (9.87 MB) | **Axis:** `X` | **Meshes:** 57 (5 X-Ray shells, 51 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `1.06 m → 3.19 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Unity GLB missing or size mismatch

**Guided Procedure Steps (3/3 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `AlternatorHousing` | Isolate Auto-Start Controller & Lock DG Prime Mover | 3 | 7.8 s | BreakerUnit, Multimeter |
| S2 | — | `RectifierBridge` | Test Rotating Rectifier Diodes & AVR Connections | 2 | 5.2 s | Multimeter |
| S3 | YES | `VoltageRegulator` | No-Load Voltage Build-Up & Frequency Verification | 2 | 5.2 s | BreakerUnit, Multimeter |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-ALT-VOLTAGE-DROOP` | `ELECTRICAL_FAULT` | CRITICAL | `VoltageRegulator` | Output Voltage Droop / Unstable AVR Regulation | PASS |
| `GUIDE-ALT-OVERHEAT` | `OVERHEATING` | CRITICAL | `StatorWindings` | Stator Winding Overheating (> 85 °C) | PASS |
| `GUIDE-ALT-VIBRATION` | `EXCESSIVE_VIBRATION` | WARNING | `AltBearings` | Bearing Wear & Generator Coupling Vibration | PASS |
| `GUIDE-ALT-DIODE-FAIL` | `START_FAILURE` | WARNING | `RectifierBridge` | Shorted Rotating Diode / Excitation Loss | PASS |
| `GUIDE-ALT-OVERLOAD` | `MECHANICAL_OVERLOAD` | WARNING | `CoolingPulley` | Generator Over-Torque & Frequency Sag | PASS |

---

### MACHINE-010 — Journal-Bearing Turbocharger (Ø60 mm) (`PROC-TRB-INSPECT-01`)
- **Status:** **FAIL** | **Model:** `turbocharger.glb` (13.11 MB) | **Axis:** `X` | **Meshes:** 65 (3 X-Ray shells, 61 solid, 1 anchor) | **Unity Sync:** Mismatch
- **Explode Avg Separation:** `0.57 m → 2.05 m` | **Live/Fault Modes:** `11/11 PASS` | **Dataset Scenarios:** `4/4`
- **Errors:** Unity GLB missing or size mismatch

**Guided Procedure Steps (3/3 PASS):**

| Step | LOTO | Target Part | Title | Beats | Paced Duration | XR Props |
|---|---|---|---|---|---|---|
| S1 | YES | `TurbineHousing` | Engine LOTO & Cool-Down Below 50 °C | 2 | 5.2 s | BreakerUnit, IrThermometer |
| S2 | — | `CompressorWheel` | Inspect Compressor Wheel, Radial & Axial Shaft Play | 2 | 5.5 s | TorqueWrench, DialIndicator |
| S3 | YES | `WastegateActuator` | Verify Oil Drain, Wastegate Stroke & Boost Build | 2 | 5.2 s | OilServiceKit, PressureGauge |

**Fix / Troubleshooting Guides (5/5 PASS):**

| Guide | Fault Type | Severity | Component | Title | Result |
|---|---|---|---|---|---|
| `GUIDE-TRB-OIL-COKE` | `OVERHEATING` | CRITICAL | `CenterHousing` | CHRA Heat Soak & Oil Coking Blockage | PASS |
| `GUIDE-TRB-BEARING-PLAY` | `EXCESSIVE_VIBRATION` | CRITICAL | `JournalBearings` | Journal Bearing Play & Wheel Scuffing | PASS |
| `GUIDE-TRB-LOW-BOOST` | `LOW_PERFORMANCE` | WARNING | `WastegateActuator` | Low Boost Pressure & Stuck Wastegate | PASS |
| `GUIDE-TRB-OIL-LEAK` | `LEAKAGE` | WARNING | `CompressorHousing` | Oil Seepage Into Compressor Intake Duct | PASS |
| `GUIDE-TRB-SURGE` | `MECHANICAL_OVERLOAD` | WARNING | `CompressorWheel` | Compressor Surge & Over-Boost Spike | PASS |


---

## Honest Scope Note
- All automated checks above executed directly against the real GLB binaries, catalog seeds, `machine3DConfig.js`, `machineAnimations.js`, `stepChoreography.js`, and Unity sync artifacts on disk.
- Unity Editor C# compilation & interactive Play-Mode visual inspection require opening `unity-client/AR Maintainance System` in Unity `6000.6.10f1` (not runnable headless in this offline sandbox).
