# Engineering Review: Single-Screen Guided Procedure Cockpit & Fullscreen 3D/AR HUD

**Target:** `frontend/src/pages/MaintenanceProcedurePage.jsx`, `frontend/src/components/InductionMotor3DViewer.jsx`, `frontend/src/styles/workflows.css`
**Status:** Plan only — no implementation edits made yet.

## 0. Scope Challenge
The user wants to replace the scrolling split-page layout in `MaintenanceProcedurePage.jsx` with a **single-screen maintenance cockpit** where:
1. **All steps and guidance are visible on one viewport** without hunting/scrolling.
2. **Every active step overlays directly onto the 3D/AR model** — showing *which component to touch*, *what action to take*, and *how to fix it* (3D projected callout pin + leader line).
3. **Fullscreen Mode (`100vw × 100vh`) preserves ALL information** (step list, active step checklist, Do's/Don'ts, PPE, tools, pass criteria, safety gate, camera/AR toggle) as compact translucent HUD panels over the full-screen 3D/AR canvas.

**Simplest complete architecture:**
- Do **not** add a new 3D label dependency (`drei` / `CSS2DRenderer` package churn). Compute **one pure 2D screen-space projection** (`worldPos.project(camera)`) inside `InductionMotor3DViewer.jsx`'s existing animation loop and update a single positioned HTML callout overlay directly via ref (60 fps, zero React re-renders per frame!).
- Reuse the existing `TroubleshootGuide` & `MaintenanceProcedure` data already returned by `/api/maintenance/procedures/:procedureCode` — zero backend schema changes needed.
- Reuse the existing `LIGHTING_PRESETS` and `getUserMedia` camera feed pattern if the user enables live AR inside fullscreen.

## 1. Verified Findings on Current Code

- `[CRITICAL] (confidence: 10/10)` `frontend/src/pages/MaintenanceProcedurePage.jsx:394-418` + `frontend/src/styles/workflows.css:546-550` — **Scrolling layout starves the 3D twin and hides steps above the fold.**
  - Motivating lines: `.procedure-grid { grid-template-columns: minmax(0, 1.17fr) minmax(350px, 0.83fr); }` below a tall `.progress-card` (`.step-rail { grid-template-columns: repeat(auto-fit, minmax(142px, 1fr)); }`) and `.tool-strip`. On the user's laptop viewport, Step 1 wraps onto two rows of step cards, pushes the active step far down, and squeezes the 3D motor into a tiny narrow column.
- `[CRITICAL] (confidence: 10/10)` `frontend/src/pages/MaintenanceProcedurePage.jsx:406-412` — **Missing `modelUrl` prop & hardcoded X-ray list.**
  - Motivating lines: `xray={['Stator', 'Rotor', 'Impeller', 'ScrewRotors'].includes(currentStep.associatedComponentKey)}` and no `modelUrl={machine?.assets?.modelUrl || ''}` passed. Internal components on `MACHINE-004..010` (`HelicalBullGear`, `PlatePack`, `PistonAssembly`, `PlanetGears`, `WedgeGate`, `ClawRotor`, `JournalBearings`, `MechanicalSeal`) **never auto-enable X-ray** when selected!
- `[CRITICAL] (confidence: 10/10)` `frontend/src/components/InductionMotor3DViewer.jsx` — **No spatial 3D callout pin or fullscreen support.**
  - The viewer pulses the target mesh red (`emissive: 0xef4444`) but shows no floating label, touch target ring, or action summary anchored to the 3D part — and has no `document.fullscreenElement` / `100vw × 100vh` cockpit container.
- `[INFORMATIONAL] (confidence: 9/10)` `frontend/src/pages/MaintenanceProcedurePage.jsx:410` — **Explode only triggers on one literal string.**
  - Motivating line: `exploded={currentStep.animationTrigger === 'EXPLODE_INTERNAL_CORE'}` — user has no manual X-Ray, Explode, Reset, or Lighting toggle directly on the guided procedure stage.

## 2. Proposed Architecture (One-Screen Cockpit + Fullscreen AR/HUD)

```
┌────────────────────────────────────────────────────────────────────────────┐
│ TOP STRIP (52px, fixed): ← Back | PROC code | Title | 1/7 Progress | [FS] │
├──────────────┬──────────────────────────────────────────────┬──────────────┤
│ ALL STEPS    │  MAIN 3D / AR INTERACTIVE STAGE (flex: 1)    │ ACTIVE FIX   │
│ RAIL (230px) │                                              │ HUD (340px)  │
│              │   • Full PBR 3D model (or live camera AR)    │              │
│ ✓ 01 LOTO    │   • Projected HTML callout pin anchored to   │ • Pass spec  │
│ ● 02 Fan     │     the EXACT active CAD part bbox center:   │ • Step PPE   │
│ ○ 03 Rotor   │     ┌─────────────────────────────────┐      │ • Tools      │
│ ○ 04 Stator  │     │ ● TARGET: TERMINALBOX           │      │ • Checklist  │
│ ○ 05 Shaft   │     │ Open cover & verify 0.0 V AC    │      │   (checkable)│
│ ○ 06 Reasm.  │     │ Action: EXPLODE / X-RAY         │      │ • Do / Don't │
│ ○ 07 Test    │     └─────────────────────────────────┘      │ • Safety gate│
│              │   • Bottom bar: [X-Ray] [Explode] [Light]    │ [Prev] [Done]│
│              │     [Camera AR] [Reset] [⛶ Fullscreen]       │              │
└──────────────┴──────────────────────────────────────────────┴──────────────┘
```

- **Viewport-locked (`height: calc(100vh - var(--topbar-height))`):** zero page scroll on desktop; the 3 columns fill 100% of the screen cleanly. Only the right HUD body scrolls internally if a step has many Do's/Don'ts.
- **Fullscreen Mode (`100vw × 100vh` via native Fullscreen API + CSS fallback):** expands the **entire cockpit wrapper** (NOT just the `<canvas>`!), so **ALL** steps, **ALL** instructions, checklist, Do's/Don'ts, PPE, tools, pass spec, safety gate, **AND** the live 3D/AR callout stay visible as crisp glassmorphic floating overlays over the full-screen 3D/AR canvas! Users can also collapse left/right overlay rails to 48px icons if they want an unobstructed view.
- **True 3D-to-2D Projected Callouts (`InductionMotor3DViewer.jsx`):**
  - Accepts optional `callout={{ componentKey, stepNumber, title, actionText, isSafetyCritical, passCriteria }}` prop AND `showAllPartPins` toggle.
  - Inside the animation loop, projects the bounding-box center of `componentKey`'s meshes (`vec.project(camera)`) straight onto a lightweight DOM overlay ref (0 React re-renders per frame; hidden when behind camera `z > 1`; clamped cleanly inside canvas margins with a subtle pulsing target dot + leader line!).
  - When `showAllPartPins` is enabled (toggle in toolbar), displays numbered step badges (`01`, `02`, `03`…) anchored directly on **every** component touched in the procedure — clicking a pin jumps straight to that step!

## 3. Data Flow & Failure Modes
1. **Single source of truth:** `MaintenanceProcedurePage.jsx` passes `activeStep` → `InductionMotor3DViewer` (`highlightedComponent`, `modelUrl`, `xray`, `exploded`, `callout`, `stepPins`, `lightingPreset`).
2. **Smart X-Ray auto-detection:** replace the hardcoded 4-part array with a real map covering internal parts across all 10 machines (`Stator`, `Rotor`, `Bearings`, `Impeller`, `MechanicalSeal`, `ScrewRotors`, `OilSeparatorTank`, `HelicalBullGear`, `InputPinion`, `TaperedBearings`, `PlatePack`, `PistonAssembly`, `RodSeals`, `SunGear`, `PlanetGears`, `WedgeGate`, `StemPacking`, `ClawRotor`, `RectifierBridge`, `JournalBearings`, `CenterHousing`).
3. **Edge cases handled:**
   - **Behind-camera / off-screen pin:** hide or clamp smoothly so labels never clip off edge or overlap the safety gate.
   - **Fullscreen API rejected/unavailable (iOS Safari):** CSS `.is-fullscreen` fallback (`position: fixed; inset: 0; z-index: 999`) guarantees fullscreen works identically on every device.
   - **Camera permission denied in AR toggle:** falls back smoothly to the PBR studio background with a small inline status chip (never blanks the canvas).
   - **Mobile portrait (`< 960px`):** switches cleanly to full-bleed 3D stage on top + horizontal step pills + swipeable/collapsible bottom HUD sheet containing all step details.

## 4. Test & Verification Plan
- `npm run build` in `frontend/` passes with zero errors.
- Manual/visual checklist across `MACHINE-001` (Motor), `MACHINE-004` (Gearbox), `MACHINE-005` (PHE), `MACHINE-006` (Hydraulic), `MACHINE-008` (Gate Valve):
  - All 7 steps visible simultaneously with zero main-page scrolling on desktop.
  - Projected callout dot tracks the exact `TerminalBox` / `CoolingFan` / `HelicalBullGear` mesh smoothly while orbiting/zooming and stays clamped on screen.
  - Clicking a numbered 3D pin (`01`..`07`) switches to that step.
  - Toggling **Fullscreen** expands the whole cockpit while keeping steps, checklist, PPE, tools, Do's/Don'ts, pass criteria, safety gate, and 3D callout visible and interactive.
  - `Esc` exits fullscreen cleanly; camera AR toggle stops tracks on exit/unmount (no camera leak).

## 5. Decisions Before Building
- **D1 — Layout preset:**
  - `D1a` *(recommended)*: 3-pane single-screen cockpit (Left compact step rail · Center dominant 3D/AR stage with projected callout pins · Right complete active-step HUD) that expands as a glass overlay HUD in Fullscreen.
  - `D1b`: Full-bleed 3D/AR always with floating cards at all times (even before entering Fullscreen).
- **D2 — 3D Step Pins:**
  - `D2a` *(recommended)*: Active step gets a rich callout card + pulsing dot on the exact CAD part; toggleable **`All Pins`** button shows clickable numbered pins (`01`–`07`) on every component touched across the whole procedure.
  - `D2b`: Only the single active-step callout pin.
- **D3 — Live Camera AR toggle inside `/procedures/:code`:**
  - `D3a` *(recommended)*: Add an optional **`Camera AR`** toggle right in the procedure toolbar (with camera-leak guard & lighting presets) so technicians never have to leave the page to switch into AR.
  - `D3b`: Keep live camera AR solely on `/ar/:machineId`.
