# Review & Upgrade Three.js (`^0.160.0`) Rendering Setup — IndusXR

**Date:** 2026-12-29  
**Targets:** [InductionMotor3DViewer.jsx](../../frontend/src/components/InductionMotor3DViewer.jsx) & [pbrMaterials.js](../../frontend/src/data/pbrMaterials.js)  
**Verified Baseline:** `ACESFilmicToneMapping`, `SRGBColorSpace`, and `studio` exposure `1.12` are **already enabled** (`lines 187–190`). Four real gaps remain below.

---

## ELI5

Our Three.js renderer already uses movie-grade tone mapping (`ACESFilmic`) and `sRGB` output, and we already have real Poly Haven `.hdr` files on disk. However, the models still lose crisp metallic shine for three concrete reasons: every textured `.glb` material (chrome, brushed steel, painted iron, and rubber!) is forced to the **same flat reflection strength**, **anisotropic filtering is completely off** (so fine grain blurs at grazing angles), and the fallback environment (`RoomEnvironment`) is soft and flat instead of a high-contrast industrial warehouse. This plan fixes all three in ~80 lines of clean code — zero new packages and zero `.glb` re-bakes required.

---

## Before → after

| Rendering Setting | Before (Verified on Disk) | After |
| --- | --- | --- |
| Tone mapping & color space | `ACESFilmicToneMapping`, `SRGBColorSpace`, `studio` exposure `1.12`, `shopfloor` `1.05` | Confirmed & kept (`studio` **`1.08–1.12`**, `shopfloor` **`1.05`**, `daylight` **`1.15`**) |
| Environment map (PMREM / HDRI) | Soft flat `RoomEnvironment` fallback; `studio` loads `studio_small_09_1k.hdr`; switching presets **does not** swap HDRI | **High-contrast procedural Industrial Warehouse PMREM** fallback (dark ceiling, bright overhead LED strip bars, warm skylight wall, cool steel bounce); live HDRI swap when cycling presets; `machine_shop_02_1k.hdr` available for `studio`/`shopfloor` |
| `envMapIntensity` per material | **Flat `envMapIntensity = activePreset.envIntensity` (`envScale = 1.0`)** on EVERY textured `.glb` material (`lines 451–454`) | **Physics-calibrated `getMaterialEnvScale(mat, rawName)`**: bare chrome **`1.50`**, brushed steel/brass/copper **`1.30`**, aluminum/fasteners **`1.20`**, painted accents **`0.85`**, powder-coated cast iron **`0.72`**, raw sand-cast iron **`0.58`**, matte rubber **`0.50`** |
| Texture anisotropy | **Not set** (`anisotropy = 1` default → blurry at grazing angles) | **`anisotropy = renderer.capabilities.getMaxAnisotropy()`** applied to every PBR map (`map`, `normalMap`, `roughnessMap`, `metalnessMap`, `aoMap`, `emissiveMap`) |
| Embedded `aoMap` detection | `hasRealEmbeddedTextures` ignores `baseMat.aoMap` (`line 446`) | Checks `aoMap` too + preserves baked `aoMapIntensity` cleanly |

---

## Why it matters

- Bare brushed steel, bolts, and chrome only look *metallic* when they reflect **bright light strips next to dark shadows** (high-contrast warehouse HDRI + `envMapIntensity` `1.2–1.5`).
- Matte rubber and cast iron look *grounded* (not milky grey) when their `envMapIntensity` is dialed down to `0.50–0.72`.
- Setting `getMaxAnisotropy()` keeps our new `1024px`/`2048px` brushed streaks and orange-peel normals razor-sharp across curved shafts, cooling fins, and bolted flanges seen from side angles.

---

## What caused this work

User requested `/gstack-autoplan` to review and upgrade our Three.js `^0.160.0` rendering setup for tone mapping, high-contrast warehouse PMREM/HDRI, per-material `envMapIntensity`, and max anisotropic filtering.

---

## Big decisions

1. **D1 — Default HDRI for the `studio` preset**
   - **`d1a` (recommended):** Keep `studio_small_09_1k.hdr` for `studio` **only if** replaced by our crisp **`machine_shop_02_1k.hdr`** industrial warehouse HDRI (stronger dark-vs-bright specular contrast on bolts & brushed steel!), and upgrade the fallback to a **high-contrast procedural Industrial Warehouse PMREM** (dark floor/rafters + overhead high-bay LED light strips).
   - `d1b`: Keep `studio_small_09_1k.hdr` for `studio` and use `machine_shop_02_1k.hdr` only for `shopfloor` / `darkbay` (upgrade only the fallback).

2. **D2 — `exposure` cap across presets**
   - **`d2a` (recommended):** Keep all default presets tightly calibrated in `1.00–1.15` (`studio`: **`1.10`**, `shopfloor`: **`1.05`**, `daylight`: **`1.15`**, `darkbay`: **`1.00`**) so bright highlights never blow out under `ACESFilmicToneMapping`.
   - `d2b`: Leave existing `daylight: 1.24` and `darkbay: 0.92` unchanged.

3. **D3 — Dynamic HDRI reload when user cycles lighting presets**
   - **`d3a` (recommended):** Cache compiled PMREM textures per HDRI URL and swap `scene.environment` live when `effectivePresetKey` changes (disposed cleanly on unmount).
   - `d3b`: Load HDRI only once on mount (simpler, keeps initial preset environment).

4. **D4 — Rebuild frontend after edit**
   - **`d4a` (recommended):** Edit [pbrMaterials.js](../../frontend/src/data/pbrMaterials.js) and [InductionMotor3DViewer.jsx](../../frontend/src/components/InductionMotor3DViewer.jsx), then run `npm --prefix frontend run build` to verify clean compilation.

**Bigger outcome (recommended off):** Optional `EffectComposer` + subtle `UnrealBloomPass` + `GTAOPass` screen-space AO toggle. Heavy on mobile WebView GPU — not needed right now since our `1024`/`2048` PBR maps already include baked crevice AO + high-contrast warehouse PMREM.

---

## Implementation plan

1. **`frontend/src/data/pbrMaterials.js`:**
   - Export **`getMaterialEnvScale(mat, rawName)`** mapping our material names (`PBR_*` from `pbr-bake-gltf.mjs` + CAD keywords) strictly to:
     - Chrome/mirror: `1.50`
     - Brushed stainless / brass / copper / Inconel machined: `1.32`
     - Aluminum / dark oxide fasteners: `1.20`
     - Fluids / glass: `1.35`
     - Painted accents / handwheels / guards / ports: `0.85`
     - Powder-coated cast iron bodies: `0.72`
     - Raw sand-cast iron / oxidized exhaust: `0.58`
     - Matte rubber / polyamide fans: `0.50`
   - Export **`createIndustrialWarehousePMREM(pmremGenerator)`** building a lightweight off-screen `THREE.Scene` with a dark steel ceiling (`#111827`), high-intensity overhead LED bay strips (`emissive: 0xffffff`, intensity `6–9`), a warm skylight bay window, subtle cool side fill panels, and a muted concrete floor bounce — producing crisp metallic specular bars with zero network wait!
   - Update `LIGHTING_PRESETS` exposures to `1.00–1.15` (`studio: 1.10`, `shopfloor: 1.05`, `daylight: 1.15`, `darkbay: 1.00`).
2. **`frontend/src/components/InductionMotor3DViewer.jsx`:**
   - Use `createIndustrialWarehousePMREM(pmremGenerator)` as the instant high-contrast fallback instead of bland `RoomEnvironment` (and remove unused `RoomEnvironment` import).
   - Point `studio` & `shopfloor` to `/assets/hdri/machine_shop_02_1k.hdr` (if `d1a`), cache PMREM textures by URL, and swap `scene.environment` dynamically when `lightingPreset` changes (if `d3a`), disposing every cached PMREM texture on unmount.
   - Inside `setupMeshVisuals`:
     - Check `baseMat.aoMap` alongside `map`/`normalMap`/`roughnessMap`/`metalnessMap`.
     - Compute `const envScale = getMaterialEnvScale(mat, rawName);` and set `mat.envMapIntensity = activePreset.envIntensity * envScale;` (stored in `meshEntries` so live preset switches keep the exact per-material contrast ratio!).
     - Apply `const maxAniso = renderer.capabilities.getMaxAnisotropy();` across `map`, `normalMap`, `roughnessMap`, `metalnessMap`, `aoMap`, and `emissiveMap` (setting `tex.needsUpdate = true`).
3. **Verify:** Run `npm --prefix frontend run build` and check zero warnings/errors introduced.

### Alternatives considered
- **Downloading a new external HDRI:** Blocked by offline sandbox; `/assets/hdri/machine_shop_02_1k.hdr` is **already** a real 1K Poly Haven industrial machine shop HDRI on disk!
- **Global `envMapIntensity = 1.3` on everything:** Rejected — would make rubber gaskets and matte cast-iron stands look shiny and milky grey.

### Trade-offs
- Max anisotropy (`8x–16x` on desktop GPUs) has negligible cost on modern GPUs and keeps grazing-angle textures noticeably sharper.
- Using `machine_shop_02_1k.hdr` in `studio` produces stronger dark/bright reflections on bare steel (looks far more realistic on machinery, slightly moodier than white studio).

### What can't be undone
- **Nothing:** Two small frontend file edits, fully git-reversible.

### What's still uncertain
- Subjective balance of `1.32`–`1.50` metal reflections vs `0.50`–`0.72` matte housings should be visually inspected in your browser (`Ctrl+Shift+R`) across light/dark bays.

---

## Review record
- **Second-model autoplan read:** Not run (Windows sandbox blocks Git Bash `msys-2.0.dll` with `0xC0000022`). Proceeding directly to owner approval with full disclosure.
