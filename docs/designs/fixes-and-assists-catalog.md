# Machine-by-Problem Fixes & Assists Catalog

## ELI5
Right now, each of the 4 industrial machines in IndusXR only has one generic repair guide. Even when the app detects three different faults (overheating, vibration, or overload), it sends the technician to that exact same guide. And when you open Quick Assist, Machine Details, or Mobile AR, you want to pick the actual problem you see on the floor before jumping into steps. This plan adds 5 real problems per machine (20 total) with symptoms, causes, 60-second checks, quick fixes, PPE, tools, and escalation rules — all linked straight to the matching 3D CAD part and safety-gated repair procedure. Nothing builds until you approve this plan.

## Before → after
- **Before:** 4 machines × 1 catch-all procedure each. `telemetryEngine.js` routes `OVERHEATING`, `EXCESSIVE_VIBRATION`, and `MECHANICAL_OVERLOAD` to the same single procedure per machine. There is no browsable problem → cause → quick-fix catalog, and `MachineDetailsPage.jsx` jumps straight to `procedures[0]`.
- **After:** 4 machines × 5 realistic problems (20 guides total), fault-specific routing in `telemetryEngine.js`, a reusable `TroubleshootGuidePanel` embedded in `AssistPage.jsx`, `MachineDetailsPage.jsx`, and `FaultMonitoringPage.jsx`, a cross-machine `/fixes` browser, and `?part=<key>&xray=1&explode=1` deep-linking into `MobileARPage.jsx` (which now shows a problem picker before Step 1).

## Why it matters
For an industrial maintenance assistant (and a 7th-sem PBL demo), technicians don't think in procedure codes — they think in symptoms (*"motor is hot"*, *"pump is leaking"*, *"compressor pressure dropped"*, *"gearbox is knocking"*). Showing exact fixes linked directly to our realistic Engine-X 3D CAD parts makes every screen — Desktop, Quick Assist PWA, Telemetry, and Mobile AR — feel like a real diagnostic product instead of a single-script demo.

## What caused this work
1. User asked to *"show fixes and assists for each type of machine and problems, first generate a plan"*.
2. User also reported that opening the frontend didn't show problems to pick — it jumped straight into steps (already fixed in `MobileARPage.jsx` picker drawer; still missing multiple real problems per machine in backend seed data).
3. Recent session fixes already upgraded all 4 machines to real Engine-X `.glb` CAD models with exact 7-key component mapping (`InductionMotor3DViewer.jsx`), fixed per-machine thresholds in `FaultMonitoringPage.jsx` & `AssistPage.jsx`, and fixed duplicate session creation and AR safety-gate swallowing.

## Big decisions
1. **Guide data vs. extra full 7-step procedures (Pick: Option A — 20 rich `TroubleshootGuide` records + reuse the 4 full 7-step procedures)**
   - **Option A (recommended):** Add a dedicated `TroubleshootGuide` model with 20 problem guides (5 per machine) covering symptoms, likely causes, 60-sec triage, immediate fixes, PPE/tools, escalation rule, and 3D part highlight flags — while keeping the 4 existing full 7-step safety-gated procedures linked from them. Smallest surface area, zero bloat, fast to verify.
   - **Option B:** Write 8 brand-new full 7-step procedures (3 per machine = 12 full procedures, ~2,500 lines of seed content). Higher maintenance, redundant safety gates for triage-level issues.
2. **Where users browse all machines × problems (Pick: Option A — new `/fixes` route + embedded panel)**
   - **Option A (recommended):** Add `/fixes` (`FixesCatalogPage.jsx`) in the sidebar for browsing/searching across all 4 machine types × 20 problems, AND embed the compact `TroubleshootGuidePanel.jsx` inside `/assist` (mobile companion), `/machines/:machineId` (synced with 3D twin), and `/monitoring/:machineId` (paired with live fault alerts).
   - **Option B:** Put the full catalog inside `/assist` only (clutters the phone scanner UX and hides it from desktop operators).
3. **Bigger outcome (recommended off):** Add an LLM/RAG manual-ingestion feature or AI chat that answers free-text fault descriptions from uploaded OEM PDFs. *What it takes:* PDF parser, vector store, API key/cost, and prompt-injection/safety-hallucination guardrails. Not worth it right now because 20 deterministic, reviewed engineering guides are instant, free, offline-friendly, and 100% safe for LOTO demos.

## Implementation plan
The core problem is that IndusXR only stores one generic procedure per machine and routes every fault to it, giving technicians no symptom-to-fix triage. The one idea is a single `TroubleshootGuide` catalog (20 problem guides, 4 machines × 5 problems) seeded at startup, served by two read-only endpoints, and rendered through one shared `TroubleshootGuidePanel` across Quick Assist, Machine Details, Telemetry, and a new `/fixes` page. We reuse the existing Express/Mongoose seeding pattern in `backend/src/server.js`, existing `InductionMotor3DViewer` component keys, and existing design tokens in `frontend/src/styles/`. Nothing existing is deleted; the single `faultMap.proc` fallback stays as a default for unknown machine IDs.

### Files & Steps
1. **Backend model & seed data**
   - Create `backend/src/models/TroubleshootGuide.js`: schema with `guideCode` (unique), `machineId`, `category`, `faultType`, `severity` (`ADVISORY` | `WARNING` | `CRITICAL`), `title`, `symptoms[]`, `likelyCauses[]`, `quickChecks[]`, `immediateFixes[]`, `affectedComponentKey`, `openInXray`, `openExploded`, `requiredPpe[]`, `requiredTools[]`, `safetyWarning`, `estimatedMinutes`, `whenToEscalate`, `recommendedProcedureCode`.
   - Create `backend/src/seed/troubleshootCatalogData.js`: 20 guides (5 per machine, mapped to real 3D keys):
     - `MACHINE-001` Motor: Overheating (`CoolingFan`), Bearing Wear (`Bearings`), Overload (`Shaft`), Phase Imbalance (`TerminalBox`), Won't Start (`Stator`).
     - `MACHINE-002` Pump: Cavitation (`Impeller`), Seal Leak (`MechanicalSeal`), Overheating (`VoluteCasing`), Low Flow (`SuctionFlange`), Misalignment (`PumpShaft`).
     - `MACHINE-003` Compressor: Overheating (`Aftercooler`), Vibration (`ScrewRotors`), Low Pressure (`IntakeFilter`), Oil Carryover (`OilSeparatorTank`), Overload (`DriveMotor`).
     - `MACHINE-004` Gearbox: Sump Overheating (`OilSumpBreather`), Gear Pitting (`HelicalBullGear`), Seal Weepage (`OilSeals`), Torque Overload (`OutputShaft`), Bearing Play (`TaperedBearings`).
   - Seed all 20 via upsert in `ensureSeedData()` inside `backend/src/server.js`.
2. **Backend API & fault routing**
   - In `backend/src/routes/machineRoutes.js`: add `GET /api/machines/:machineId/assists` (supports `?faultType=` & `?q=`, pins guides matching open faults to the top).
   - In `backend/src/routes/maintenanceRoutes.js`: add `GET /api/maintenance/assists` (filters: `machineId`, `category`, `severity`, `q`).
   - In `backend/src/services/telemetryEngine.js`: upgrade `faultMap` so `OVERHEATING`, `EXCESSIVE_VIBRATION`, and `MECHANICAL_OVERLOAD` each attach the matching `affectedComponentKey` AND `recommendedGuideCode` (while still pointing `recommendedProcedureCode` to the machine's full procedure).
3. **Frontend UI (one shared component)**
   - Create `frontend/src/components/TroubleshootGuidePanel.jsx`: keyword search, severity/active-fault filter chips, expandable fix cards with checkable quick-fix items, PPE/tools, escalation rule, and 3 actions: **Inspect in 3D** (calls callback to highlight/X-ray/explode), **Open AR Guide** (`/ar/:machineId?part=<key>&xray=<0|1>&explode=<0|1>`), and **Start Guided Fix** (`/procedures/:code`). Handles empty, loading, and API-error states cleanly.
   - Create `frontend/src/pages/FixesCatalogPage.jsx` (`/fixes`), register route in `frontend/src/App.jsx`, add link in `frontend/src/components/Navbar.jsx`, and add breadcrumb metadata in `frontend/src/components/Topbar.jsx`.
   - Embed `TroubleshootGuidePanel` in `frontend/src/pages/MachineDetailsPage.jsx` (wires *Inspect in 3D* straight to `selectedCompKey`, `xray`, `exploded`), `frontend/src/pages/AssistPage.jsx` (pins active fault fixes right below live telemetry), and attach matching quick-fix preview + CTA inside `frontend/src/pages/FaultMonitoringPage.jsx`.
   - Update `frontend/src/pages/MobileARPage.jsx` to read `?part=`, `?xray=1`, and `?explode=1` query params on mount so AR links open directly on the faulty CAD part.
4. **Verification / Tests**
   - Backend smoke script: verify all 20 guides seed cleanly, verify `GET /api/maintenance/assists` & `GET /api/machines/MACHINE-001/assists` return 200 with expected counts/filters, and verify empty/404 behavior for unknown machine IDs.
   - Frontend verification: `npm run build` in `frontend/` passes with zero errors, probe `/fixes`, `/machines/MACHINE-001`, `/assist`, `/monitoring/MACHINE-001`, and `/ar/MACHINE-001?part=Bearings&xray=1`.
   - Failure-mode checks: API offline shows readable error state in `TroubleshootGuidePanel` (never blank screen); unknown query params in `MobileARPage` are ignored safely; `ensureSeedData()` upsert stays idempotent across restarts.

### Alternatives
- **Hardcode fixes in a frontend JSON file:** Rejected because `FaultMonitoringPage`, `AssistPage`, and `telemetryEngine.js` all need the same guide codes and single source of truth; seeding MongoDB also keeps admin/newly registered machines extensible.
- **Add 8 extra full 7-step procedures right away:** Rejected for now as unnecessary bloat; the 20 concise guides cover triage + immediate fixes while reusing the 4 safety-gated procedures.

### Trade-offs
- Keeps only 1 full 7-step procedure per machine (though 5 quick-fix guides per machine), so two distinct problems on the same machine may share the same final safety-gated teardown procedure.
- Reuses MongoDB seeding (`ensureSeedData`), which adds ~20 small upserts (~50ms) at server startup.

### What can't be undone
Nothing: all new records are idempotent MongoDB upserts in a separate `TroubleshootGuide` collection, all API endpoints are read-only `GET`s, and frontend additions don't mutate existing data or remove any existing routes.

### What's still uncertain
- `MACHINE-003` uses Engine-X's 2-stage reciprocating air compressor `.glb` mapped onto the `ScrewRotors`/`AirendHousing` keys; the guide copy should mention the compressor symptom/check generically enough to match both the catalog name and the visible 3D parts.
- Whether `backend/src/models/FaultRecord.js` should also store `recommendedGuideCode` (additive optional field, default `''`) or compute it dynamically from `(machineId, faultType)`. Storing it optionally is cleaner for historical fault cards.

## Review record
- Second-model read (`gstack-autoplan run`) **skipped**: the command sandbox in this session blocks Git Bash (`msys-2.0` `NtCreateDirectoryObject 0xC0000022`) and writes to `~/.gstack`. Never substituted with a self-review. To run it manually later in PowerShell/Git Bash:
  `~/.gemini/antigravity-cli/skills/gstack/bin/gstack-autoplan run --out .gstack/tmp/autoplan/manual --plan docs/designs/fixes-and-assists-catalog.md --native-model gemini`
