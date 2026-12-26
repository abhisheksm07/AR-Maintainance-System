# IndusXR Telemetry Values, Data Realism & Engineering Significance

This document explains **every sensor value IndusXR fetches**, **how real the numbers are today**, **why each metric matters in industrial maintenance**, and **how to swap in raw factory/research CSV datasets** without changing application code.

---

## 1. What Values IndusXR Fetches

Every 3 seconds, the backend telemetry engine (`backend/src/services/telemetryEngine.js`) records one reading per machine into MongoDB (`SensorReading`), evaluates rule-based fault thresholds, emits real-time updates over **Socket.IO**, and serves REST APIs to the web app, Quick Assist PWA, and Unity XR client.

### Core Telemetry Fields

| Field | Unit | Meaning | Stored In |
|---|---|---|---|
| `temperatureC` | `°C` | Casing, winding, oil sump, or process discharge temperature | `SensorReading` |
| `rpm` | `RPM` | Rotational shaft/rotor speed (`0` for static machines like heat exchangers & gate valves) | `SensorReading` |
| `vibrationMmS` | `mm/s RMS` | Overall broadband mechanical vibration velocity (ISO 10816-3 metric) | `SensorReading` |
| `torqueNm` | `Nm` | Shaft, carrier, hydraulic clamping, or valve stem actuation torque | `SensorReading` |
| `operatingStatus` | enum | `NORMAL`, `WARNING` (torque overload), or `CRITICAL` (overheat / excessive vibration) | `SensorReading` |
| `source` | enum | Data provenance tag: `REAL_DATASET`, `BENCHMARK_TRACE`, `HARDWARE`, or `SIMULATED` | `SensorReading`, `FaultRecord` |
| `datasetRef` | string | Human-readable source label shown in the UI (e.g., *CWRU Bearing & IEC 60034-1*) | `SensorReading`, `FaultRecord` |

### Endpoints & Realtime Events

| Channel | Path / Event | Purpose |
|---|---|---|
| REST | `GET /api/telemetry/:machineId` | Last 20 readings, open/recent faults, active scenario, and `datasetInfo` provenance |
| REST | `GET /api/telemetry/:machineId/live` | Latest single reading + top 3 active faults (used by Unity XR / lightweight polling) |
| REST | `GET /api/telemetry/:machineId/dataset-info` | Source tier, dataset name, reference URL, and provenance note |
| REST | `POST /api/telemetry/:machineId/simulate` | Switch active replay scenario (`NORMAL`, `OVERHEAT`, `BEARING_WEAR`, `OVERLOAD`) |
| Socket.IO | `telemetry:update` | Pushes each new reading live to `/monitoring/:id` and `/assist` |
| Socket.IO | `fault:detected` | Fires once per new unresolved fault with matched `affectedComponentKey`, `recommendedGuideCode`, and `recommendedProcedureCode` |

---

## 2. How Real Are These Values? (Honest Provenance Tiers)

IndusXR labels every reading explicitly so evaluators and technicians never confuse simulated data with real sensor streams:

| Source Tag | Badge Color | Status in This Repo | What It Actually Is |
|---|---|---|---|
| **`REAL_DATASET`** | Green | **Ready (importer included)** | Actual recorded rows imported from downloaded CSV files (CWRU, NASA IMS, UCI Hydraulic, UCI MetroPT-3, or real plant logs) via `scripts/import-dataset.mjs` |
| **`BENCHMARK_TRACE`** | Blue | **Active default for all 10 machines** | Deterministic sequential replay frames calibrated to published industrial standards (IEC, ISO 10816-3, AGMA, API 600, TEMA, IEEE) and published fault envelopes from CWRU, NASA IMS, and UCI datasets. **Not random noise, and not raw downloaded CSV rows or live plant sensors.** |
| **`HARDWARE`** | — | **Schema-ready** | Reserved for live MQTT / OPC-UA / ESP32 / PLC edge-sensor ingestion |
| **`SIMULATED`** | Amber | **Fallback only** | Generic default readings for custom admin-registered machines without a dataset |

> **Why honest labeling matters:** For academic/PBL evaluation and industrial safety, presenting benchmark reference traces as "live factory sensors" would be misleading. Tagging them `BENCHMARK_TRACE` — while supporting one-command upgrade to `REAL_DATASET` — keeps the engineering claim accurate and auditable.

---

## 3. Exact Per-Machine Thresholds & Reference Values

All numbers below are pulled verbatim from `backend/src/seed/machineCatalogData.js` and `backend/src/data/benchmarkDatasets.js`:

| Machine ID | Asset Name | Temp Max (`°C`) | Nominal RPM Band | Vib Max (`mm/s`) | Torque Max (`Nm`) | Normal Sample (`T / RPM / Vib / Torque`) | Overheat First Trigger (`°C`) | Bearing/Vib First Trigger (`mm/s`) | Overload First Trigger (`Nm`) | Reference Source |
|---|---|---|---|---|---|---|---|---|---|---|
| `MACHINE-001` | 3-Phase Electric Induction Motor (15 kW) | `75` | `1400–1550` | `4.5` | `65` | `54.2 / 1482 / 1.62 / 46.8` | `81.4` | `5.42` | `71.6` | [CWRU Bearing & IEC 60034-1](https://engineering.case.edu/bearingdatacenter) |
| `MACHINE-002` | Centrifugal Process Pump (22 kW) | `72` | `2750–3000` | `4.0` | `75` | `48.2 / 2904 / 1.84 / 56.2` | `74.8` | `4.86` | `82.4` | [ISO 10816-3 & KSB Pump Curve](https://www.iso.org/standard/28995.html) |
| `MACHINE-003` | Rotary Screw Air Compressor (75 kW) | `95` | `1200–3100` | `4.5` | `140` | `76.4 / 2880 / 2.12 / 102.4` | `97.6` | `5.24` | `156.4` | [UCI MetroPT-3 Compressor](https://archive.ics.uci.edu/dataset/791/metropt+3+dataset) |
| `MACHINE-004` | Industrial Helical Gearbox (37 kW) | `82` | `1380–1520` | `4.2` | `240` | `61.4 / 1478 / 1.92 / 168.5` | `86.4` | `5.18` | `268.4` | [NASA IMS & AGMA Gearbox](https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/) |
| `MACHINE-005` | Gasketed Plate Heat Exchanger (PHE-41) | `88` | `0–50` | `2.5` | `100` | `68.4 / 0 / 0.72 / 42.0` | `91.2` | `3.18` | `118.4` | [TEMA / Alfa Laval PHE](https://www.tema.org/) |
| `MACHINE-006` | Hydraulic Actuator & Gear Pump Unit | `68` | `1350–1550` | `4.0` | `95` | `49.4 / 1452 / 1.65 / 64.2` | `71.6` | `4.92` | `112.4` | [UCI Hydraulic Systems](https://archive.ics.uci.edu/dataset/447/condition+monitoring+of+hydraulic+systems) |
| `MACHINE-007` | Planetary Gearbox Reducer (5:1) | `84` | `1350–1520` | `4.2` | `320` | `62.5 / 1448 / 1.88 / 224.5` | `88.2` | `5.14` | `356.2` | [NASA IMS & AGMA 6014](https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/) |
| `MACHINE-008` | OS&Y Rising-Stem Gate Valve (NPS 4) | `95` | `0–50` | `3.0` | `85` | `58.2 / 0 / 0.68 / 42.4` | `99.4` | `3.84` | `104.2` | [API 600 / ASME B16.34](https://www.api.org/) |
| `MACHINE-009` | 3-Phase Brushless Alternator (60 kVA) | `85` | `1470–1530` | `3.8` | `180` | `64.2 / 1501 / 1.74 / 124.5` | `89.4` | `4.86` | `204.6` | [IEEE C50.13 / Stamford](https://standards.ieee.org/) |
| `MACHINE-010` | Journal-Bearing Turbocharger (Ø60 mm) | `92` | `1200–1650` | `3.5` | `110` | `74.8 / 1500 / 1.62 / 78.4` | `96.4` | `4.58` | `128.4` | [Garrett GT35 Spec](https://www.garrettmotion.com/) |

*Note on `MACHINE-003`:* The 3D `.glb` asset currently loaded is a 2-stage reciprocating air compressor mapped onto the catalog's compressor component keys (`ScrewRotors`, `AirendHousing`, etc.).

---

## 4. Why Each Metric Matters in Real Maintenance

### Temperature (`temperatureC`)
- **Insulation & lubricant life:** Under the Arrhenius rule commonly applied to motor windings (IEC 60034-1), every **~10 °C rise above rated class limit** roughly halves insulation life. In gearboxes and hydraulics, oil overheating thins viscosity, accelerates oxidation, foams, and destroys the lubricating film.
- **Process faults caught:** Blocked cooling fans (`MACHINE-001`), dead-headed centrifugal pumps (`MACHINE-002`), fouled aftercoolers (`MACHINE-003`), blocked gear breathers (`MACHINE-004`), scaled heat-exchanger plates (`MACHINE-005`), relief-valve bypassing (`MACHINE-006`), and turbocharger CHRA oil coking (`MACHINE-010`).

### Vibration (`vibrationMmS`, RMS Velocity)
- **Universal early-warning metric:** ISO 10816-3 / ISO 20816 classifies broadband RMS velocity (`mm/s`) into health zones (**Zone A/B** healthy `< 2.8–3.5 mm/s`, **Zone C** warning `4.0–4.5 mm/s`, **Zone D** critical/damage `> 7.1 mm/s`).
- **Process faults caught:** Bearing raceway fatigue/spalling (`MACHINE-001`, `004`, `007`, `009`, `010`), pump cavitation (`MACHINE-002`), compressor knocking (`MACHINE-003`), hydraulic aeration (`MACHINE-006`), and flow-induced gate valve chatter (`MACHINE-008`).

### Rotational Speed (`rpm`)
- **Slip, frequency & starvation indicator:** Induction motors sag below synchronous speed under heavy load (excess slip = overheating). Synchronous alternators MUST hold **1500 RPM ±1%** to stay at **50 Hz**. Pumps running backward or cavitating fluctuate; compressors droop when starting against trapped pressure.
- **Static assets (`MACHINE-005`, `008`):** Intentionally stay at `0 RPM` so the dashboard never raises false speed alarms on non-rotating hardware.

### Torque (`torqueNm`)
- **Direct mechanical load indicator:** Catches downstream jams, misaligned shafts, seized bearings, belt slip, and dry/binding gate-valve stems *before* a shaft shears, a coupling explodes, or a motor burns out.
- **Why per-machine limits are critical:** Earlier hardcoded UI thresholds (`65 Nm`) falsely flagged healthy `240 Nm` gearboxes and `320 Nm` planetary reducers as overloaded, while hiding real overheating on `95 °C` compressors. Reading `machine.sensorConfig.thresholds` from MongoDB fixes both false positives and missed critical alarms.

---

## 5. How Accurate Thresholds Drive the AR/3D Fix Workflow

1. **Detect:** `evaluateAndRecordTelemetry()` compares each reading against that machine's own `sensorConfig.thresholds`.
2. **Route:** `FAULT_ROUTING_MAP` links `(machineId, faultType)` directly to the exact affected 3D CAD component key (`affectedComponentKey`), quick-fix guide (`recommendedGuideCode`), and safety-gated procedure (`recommendedProcedureCode`).
3. **Highlight & Instruct:**
   - `TroubleshootGuidePanel` pins matching open faults to the top and expands them automatically.
   - `InductionMotor3DViewer` highlights the exact CAD mesh, turns outer shells translucent (`X-Ray`) for internal parts, separates assemblies (`Explode`), and anchors a 3D-projected callout pin showing what to touch and what pass criteria to meet.
4. **Verify & Close:** Completing all safety-gated steps logs an audit record in `MaintenanceHistory`, resets the machine's scenario to `NORMAL`, resolves open `FaultRecord`s, and returns the machine status to `OPERATIONAL`.

---

## 6. Upgrading Any Machine to Raw `REAL_DATASET` CSV Rows

Download a real CSV from any source above (with columns `temperatureC,rpm,vibrationMmS,torqueNm` — aliases like `temp`, `speed`, `vib`, `rms`, `load`, `ts1`, `vs1`, `eps1` are also supported), then run:

```powershell
# Example: upgrade MACHINE-001 (Induction Motor) with a real CWRU CSV
node scripts/import-dataset.mjs MACHINE-001 .\cwru_bearing.csv "CWRU Bearing Dataset (DE)" BEARING_WEAR

# Example: upgrade MACHINE-006 (Hydraulic Unit) with a real UCI CSV
node scripts/import-dataset.mjs MACHINE-006 .\uci_hydraulic.csv "UCI Hydraulic Systems (Cooler Fault)" OVERHEAT
```

This writes `backend/src/data/imported/<MACHINE_ID>.json`. Restart the backend — `benchmarkDatasets.js` detects the file automatically and switches the UI badge from blue **`BENCHMARK_TRACE`** to green **`REAL_DATASET`**.

*(Tip: to add live physical sensors later, post ESP32 / PLC / MQTT gateway payloads directly into `evaluateAndRecordTelemetry()` with `source: 'HARDWARE'`.)*

---

## 7. Quick Reference Files

- Benchmark traces & auto-loader: [`backend/src/data/benchmarkDatasets.js`](../backend/src/data/benchmarkDatasets.js)
- CSV importer script: [`scripts/import-dataset.mjs`](../scripts/import-dataset.mjs)
- Telemetry & fault engine: [`backend/src/services/telemetryEngine.js`](../backend/src/services/telemetryEngine.js)
- Telemetry API routes: [`backend/src/routes/telemetryRoutes.js`](../backend/src/routes/telemetryRoutes.js)
- Machine specs & thresholds: [`backend/src/seed/machineCatalogData.js`](../backend/src/seed/machineCatalogData.js) & [`backend/src/seed/expandedFleetData.js`](../backend/src/seed/expandedFleetData.js)
