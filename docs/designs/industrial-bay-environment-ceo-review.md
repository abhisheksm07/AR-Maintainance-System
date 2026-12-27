# CEO Plan Review: Connected Industrial Bay Environments, Power Wires & Coupled Equipment

**Date:** 2026-12-26  
**Recommended Mode:** **SELECTIVE EXPANSION** (build one cohesive, toggleable **Industrial Bay Environment Kit** wired to all 10 machines with real power cables, piping, coupled equipment, and plant floor — while auto-hiding cleanly in `Camera AR` and `Explode` so nothing obscures maintenance work!)  
**Status:** Pending decision approval (`D1`, `D2`, `D3`)

---

## 1. Step 0 — Premise Challenge & 10-Star Vision

**Why the machines currently feel "disconnected & static":**
- Right now every machine floats on an empty beige `GridHelper(8, 20)` (`InductionMotor3DViewer.jsx:255`).
- Zero physical connections exist to **electrical power**, **process piping**, **coupled loads**, or a **real factory bay** — even though our database already records every asset's real `location` (`Assembly Line A`, `Cooling Loop B`, `Utility Bay C`, `Press Shop F`, `Substation J`, etc.), `voltageV` (`415V` vs `0V`), and `ratedPowerKw`!

**The 10-Star Product (What makes reviewers say "WHOA, this feels like a real factory digital twin"):**
1. **Connected utilities that actually make engineering sense** — **415V armored power conduits + cable tray + wall MCC panel** ONLY on powered machines (`001–004, 006–007, 009`), **process piping headers** on fluid/air/steam/oil machines (`002, 003, 005, 006, 008, 010`), and **subtle animated energy/flow indicators** (amber/green power cable pulse that **turns OFF when LOTO isolates the breaker!**; blue/red/amber fluid flow pulses along pipes that **slow/stop on valve close or pump trip!**).
2. **Coupled downstream equipment** — so each machine clearly shows *what it drives or connects to*:
   - `MACHINE-001` (Motor): coupled **driven shaft & belt/pulley stand**, steel mounting skid, **MCC isolator cabinet** on back wall with **3-phase armored cable (`TubeGeometry`)** curving directly into `TerminalBox`!
   - `MACHINE-002` (Pump): **suction & discharge steel pipe headers** with bolted flanges, **overhead isolation gate valve**, pressure tee, floor sump grate, and **415V power feed** to the drive motor!
   - `MACHINE-003` (Compressor): **vertical wet-air header pipe**, overhead **compressed-air manifold + drop line**, drain line to floor grate, **415V armored cable** from MCC box!
   - `MACHINE-004` (Helical Gearbox): **short belt-conveyor drive head frame** (rollers + steel side rails + moving belt texture!), drive motor conduit to MCC box!
   - `MACHINE-005` (Plate Heat Exchanger): **insulated hot (red) & cold (blue) steel process headers** connecting cleanly to all 4 DN100 ports with flange rings + floor drainage trench!
   - `MACHINE-006` (Hydraulic Cylinder): **mini press frame / load platen**, **armored hydraulic return & supply hoses** routing cleanly to HPU manifold & floor drip tray, **415V power conduit**!
   - `MACHINE-007` (Planetary Gearbox): **heavy torque arm & mixer/drum output coupling**, steel plinth, **415V power conduit** from MCC box!
   - `MACHINE-008` (Gate Valve): **full horizontal NPS 4 steel pipeline run** entering & exiting both flanges, pipe supports/saddles, insulated pipe bands, yellow flow arrows!
   - `MACHINE-009` (Alternator): **coupled diesel prime-mover housing block**, **busbar / 3-phase armored output cables** running up a galvanized cable tray to a **substation switchgear cabinet**, exhaust duct stub!
   - `MACHINE-010` (Turbocharger): **hot insulated exhaust manifold pipe** (heat-shielded), **blue charge-air intercooler duct**, **oil supply/drain lines** down to a crankcase block!
3. **Cohesive open industrial bay backdrop (`Bay` toggle — cleanly toggleable!):**
   - Textured brushed **concrete shop floor** with **painted yellow safety boundary box** around the asset (matches real OSHA/ISO floor marking!), subtle oil-drain grates, **corner yellow steel safety bollards**, optional low rear structural wall / open-bay steel I-beam columns + overhead cable tray — **kept open on the front/left/right** so orbiting 360° never hits a wall!
   - **Auto-hidden in Camera AR (`transparentBackground = true`)** so only the real machine (+ optional wires) floats on the live camera!
   - **Auto-fades softly (e.g. `opacity: 0.25` or pulled clear) when `Explode` or `X-Ray` is active** so surrounding pipes/walls never collide with or hide exploding parts!

---

## 2. Dream State Mapping
- **Current:** Isolated CAD asset on flat beige grid with floating maintenance props.
- **This Plan (1–2 passes):** Every one of the 10 machines sits inside a grounded, realistic **connected open-bay station** with real curved `TubeGeometry` power cables, process pipes, floor safety markings, bollards, cable tray, and coupled equipment — toggleable via a single **`Environment` / `Bay`** button.
- **12-Month Ideal:** Multi-machine **Plant Floor Overview** linking all 10 stations end-to-end (`MCC → Motor → Gearbox → Conveyor`, `Pump → PHE → Return Header`), where a fault on `MACHINE-001` visually trips downstream stations (connecting seamlessly to the parked `d3` fault-chain idea!).

---

## 3. Alternatives Compared

| Option | Approach | Pros | Cons |
|---|---|---|---|
| **A) (Recommended) Procedural Connected Bay Kit** (`industrialEnvironment.js`) | One compact procedural Three.js factory-bay builder generating curved `TubeGeometry` armored cables, flanged steel pipes, concrete safety pad, bollards, cable tray, MCC cabinet, and tailored coupled equipment per machine | **0 MB extra GLB downloads**, instant offline load, **0 camera collision**, dynamically reacts to **LOTO (cable goes dark!)** & **Running/Failed flow pulses**, toggleable in 1 click, clean `.dispose()` | Slightly stylized geometric coupled props (realistic PBR materials + shadows keep it cohesive) |
| **B) External Poly Haven / Sketchfab full factory `.glb`** | Download a huge 40–100 MB warehouse GLB and drop all machines inside | Photographic architectural walls | Massive download, slow on Mobile AR, hardcoded walls block 360° orbit & exploded view, pipes won't align with any machine's real port coordinates |
| **C) Simple floor + generic cable stub only** | Just concrete slab + 1 black wire | Fast, tiny diff | Doesn't show *what* the machine connects to (still feels half-static for pumps, valves, gearboxes, PHE, turbo) |

---

## 4. Architecture & Safeguards

```
machineId + live GLB Box3 bounds + voltageV + animationState + LOTO state
   │
   ▼
frontend/src/data/industrialEnvironment.js
   ├── Shared Open-Bay Shell:
   │     concrete pad + yellow OSHA safety border + floor bolts +
   │     4 corner safety bollards + rear open steel portal frame + overhead cable tray
   ├── Power & Utility Layer (when voltageV > 0):
   │     MCC isolator cabinet + curved CatmullRom TubeGeometry armored cables +
   │     conduit clamps + live power pulse emissive (GREEN=live, OFF=LOTO isolated!)
   └── Per-Machine Coupled Rig (all 10 machines, positioned from live GLB Box3!):
         001 Belt-drive pulley load | 002 Suction/Discharge headers + valve |
         003 Air header + manifold  | 004 Conveyor drive head + rollers     |
         005 4-port hot/cold headers| 006 Press frame + hydraulic hoses     |
         007 Torque arm + mixer hub | 008 Full horizontal pipeline + stands |
         009 Prime-mover + switchgear | 010 Exhaust/charge-air/oil ducts
```

### Critical Edge Cases Handled
1. **Zero camera trapping:** Rear open portal frame only (no enclosing box walls) — 360° orbit always stays unobstructed!
2. **Zero collision with `Explode`:** Environment group sits **strictly outside** the machine's exploded AABB bounds (`pad >= 2.2m`), and optionally **dims / fades or toggles off** cleanly during Explode!
3. **Zero interference in Camera AR:** Automatically disabled when `transparentBackground === true` (keeps real camera feed clean).
4. **Live LOTO coupling:** Power cables shift from subtle glowing **amber/green live indicator** → **dark unpowered state** whenever a `[LOTO]` beat flips the breaker OFF or `mode === 'FAILED'`!
5. **Zero React re-renders & low draw calls:** Built once per machine mount, animated via simple UV/emissive updates in `setAnimationLoop`, fully disposed on unmount.

---

## 5. Decisions Needed Before Implementing
- **D1 — Mode & Scope:**
  - `A) (Recommended)` **Selective Expansion:** build the shared open-bay station (concrete pad + safety lines + bollards + steel portal + overhead cable tray) + **real curved armored power cables & MCC panel** on powered assets + **machine-specific flanged piping / coupled equipment** for all **10 machines** + **`Environment` (`Bay`) toggle** (ON by default on `MachineDetailsPage`, OFF in `Camera AR`, auto-subtle on `Explode`).
  - `B)` **Minimal Core:** concrete safety pad + power cable + basic pipe stubs only (smaller diff, skips coupled conveyor/press/prime-mover rigs).
- **D2 — Surroundings style:**
  - `A) (Recommended)` **Open Industrial Bay** (grounded concrete floor + painted safety perimeter + low rear steel I-beam frame + overhead cable tray — feels airy, bright, realistic, and never blocks 360° orbit!).
  - `B)` **Full enclosed room** (4 walls + ceiling lights — looks cinematic from inside, but risks blocking orbit zooms when exploded).
- **D3 — Live connection feedback:**
  - `A) (Recommended)` **Animated live utility indicators** — subtle flowing pulse along **pipes** (blue water, red hot loop, cyan air, amber oil) and **power conduit** status rings (green energized → dark when LOTO isolated / tripped!).
  - `B)` Static cables & pipes only.
