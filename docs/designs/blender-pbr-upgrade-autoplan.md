# Upgrade `scripts/blender-pbr-upgrade.py` — Bevel, WeightedNormal, Cycles AO & Edge-Wear Baking

**Date:** 2026-12-29  
**Target:** [blender-pbr-upgrade.py](../../scripts/blender-pbr-upgrade.py)  
**Engine compatibility:** Standard glTF 2.0 `Principled BSDF` image textures → **Three.js `^0.160.0` `GLTFLoader`** & **Unity `glTFast` `6.22.0`**

---

## ELI5

When CAD machine models go straight into a 3D engine, every 90° corner is mathematically razor-sharp (zero light glint on edges), panel seams have no natural shadow inside them, and painted housings have zero bare-metal wear on exposed rims. This plan upgrades `scripts/blender-pbr-upgrade.py` to run Blender Cycles headlessly: it adds a subtle non-destructive **Bevel + WeightedNormal** modifier so edges catch realistic highlights, builds a procedural shader with **subtle bare-metal edge wear** on painted castings, **bakes real 3D Ambient Occlusion, Base Color, Roughness, Metallic (via Emit proxy), and Normal maps** at `1024×1024`–`2048×2048` into flat image textures, replaces the procedural node graph with a clean glTF-safe `Principled BSDF`, and exports `.glb` with modifiers applied (`export_apply=True`) so WebGL and Unity show the exact same result.

---

## Before → after

| Feature | Before (`blender-pbr-upgrade.py`) | After |
| --- | --- | --- |
| Edge geometry & shading | Sharp 90° CAD edges; plain `shade_smooth()`; `export_apply=False` | Non-destructive **`BEVEL`** (`width=0.004`, `segments=2`, `limit_method='ANGLE'`, `angle_limit=radians(30)`) + **`WEIGHTED_NORMAL`** (`keep_sharp=True`, `shade_smooth`) + `export_apply=True` so chamfers export cleanly into `.glb` |
| Texture safety | Still references banned `painted_metal` (`PaintedMetal015` `"SECTOR 4B"`) | Uses clean procedural noise/grain + clean `assets-pipeline/textures/` sets only (**zero** `PaintedMetal015`) |
| Ambient Occlusion | Only checks flat 2D file `ao_path` (no bolt-recess / seam darkening) | **Real Cycles 3D `AO` bake** (`distance` scaled per model) onto packed non-overlapping UVs, wired into `glTF Material Output → Occlusion` |
| Edge wear on painted castings | None (uniform paint right up to corners) | Procedural **edge-wear mask** (`ShaderNodeBevel` normal delta + `Pointiness` fallback + noise breakup) blends painted housing into **bare brushed steel** (`metallic=0.95`, `roughness=0.28–0.38`) strictly on exposed rims |
| Baking pipeline | Unbaked procedural/mixed nodes risked glTF export drops | Bakes **all 5 maps** (`Base Color` via `DIFFUSE` color-only, `Roughness`, `Metallic` via `EMIT` proxy, `Normal` tangent-space GL, `AO`) at `1024×1024` / `2048×2048`, strips procedural nodes, wires flat `ShaderNodeTexImage` nodes into clean `Principled BSDF` |
| Scale handling | Unaware of Engine-X mm-scale CAD dimensions | Checks bounding-box extent & handles `--bevel-width 0.004` + `--auto-scale-bevel` safely (note: `MACHINE-003` Belt guard offset `-52 mm` preserved when reading `originals/`) |

---

## Why it matters

- Real industrial castings look unmistakable because **chamfered edges catch crisp specular glints**, **bolt pockets & panel seams darken via true 3D AO**, and **paint chips slightly to bare steel along exposed edges**.
- Cycles does **not** have a native `METALLIC` bake pass — baking Metallic through a temporary `ShaderNodeEmission` (`type='EMIT'`) and re-wiring clean flat `ImageTexture` nodes ensures Blender's glTF 2.0 exporter preserves 100% of the baked edge wear for both **Three.js** and **Unity `glTFast`**.

---

## What caused this work

User requested `/gstack-autoplan` to upgrade `scripts/blender-pbr-upgrade.py` with Bevel + WeightedNormal modifiers, real per-material-slot Cycles AO baking, procedural bare-metal edge wear, and `1024×1024`–`2048×2048` standard `Principled BSDF` glTF baking.

---

## Big decisions

1. **D1 — Bevel width on mixed-scale CAD models (`mm` vs `m`)**
   - **`d1a` (recommended):** Default **`width=0.004`** (exact requested value) on meter-scale meshes, with an automatic opt-in guard **`--auto-scale-bevel`** (enabled by default: if `max_dim > 20`, scales `width` proportionally so mm-scale Engine-X GLBs don't get invisible `0.004 mm` bevels; pass `--no-auto-scale-bevel` for literal `0.004`). Also enables `use_clamp_overlap=True` so thin cooling fins never self-intersect.
   - `d1b`: Strictly hardcode `width=0.004` with zero scale adaptation.

2. **D2 — Edge-wear detector method in Cycles**
   - **`d2a` (recommended):** **`ShaderNodeBevel` (8 samples)** normal-difference dot product (`1.0 - dot(bevel.Normal, geom.Normal)`) gated with multi-octave noise — works cleanly on **flat hard-edged CAD faces** (where `Geometry.Pointiness` often fails on low-poly boxes!). Falls back cleanly to `Geometry.Pointiness` with `--edge-mode pointiness`.
   - `d2b`: Use `Geometry > Pointiness` only (faster bake, weaker detection on crisp 90° low-subdivision CAD blocks).

3. **D3 — Bake resolution & output target**
   - **`d3a` (recommended):** **`1024×1024`** standard parts + **`2048×2048`** hero painted castings (`--size 1024 --hero-size 2048`), baking **non-overlapping Smart-UV islands per material slot** onto a clean `UVMap` (`margin=4`), writing finished `.glb` to `assets-pipeline/textured/` (matching existing script behavior — copy to `frontend/public/assets/models/` only after visual inspection).
   - `d3b`: Uniform **`2048×2048`** across every material slot (slower Cycles bake, much larger `.glb` files).

4. **D4 — Input source GLBs**
   - **`d4a` (recommended):** Default input to `assets-pipeline/originals/` (untouched raw CAD, re-applying the `MACHINE-003` Belt guard `-52 mm` offset) so you never double-bevel or double-bake already-textured GLBs, with `--input-dir` override.
   - `d4b`: Keep reading from `frontend/public/assets/models/`.

**Bigger outcome (recommended off):** Optional batch quality-comparison contact sheet (`scripts/render-pbr-preview.py`) rendering 4-angle Cycles turntable PNGs before/after upgrade. Nice for reviewing assets once Blender is installed; out of scope right now.

---

## Implementation plan

### Single-pass reviews
- **CEO:** Gives the project a turnkey, pro-grade Blender Cycles baking pipeline ready the moment Blender is installed locally — while our pure-Node `pbr-bake-gltf.mjs` (already baked & synced) keeps the app looking great right now.
- **Engineer:**
  - Blender 3.x/4.x/5.x safe compatibility guards (`auto_smooth` handled gracefully across Blender 4.1+ where `use_auto_smooth` was replaced by `WEIGHTED_NORMAL` / `Shade Smooth by Angle`, `Coat Weight` vs `Clearcoat`, `Specular IOR Level`, etc.).
  - Exact modifier stack:
    1. `BEVEL` (`width`, `segments=2`, `limit_method='ANGLE'`, `angle_limit=math.radians(30)`, `use_clamp_overlap=True`)
    2. `WEIGHTED_NORMAL` (`mode='FACE_AREA'`, `keep_sharp=True`)
  - Smart UV Project (`angle_limit=radians(66)`, `island_margin=0.004`) per material slot group so Cycles AO/Normal/Metallic/BaseColor/Roughness bakes never overlap!
  - Full Cycles CPU bake pass per material slot (`samples=32`, `use_denoising=False` for fast clean data passes, `margin=4`):
    - **AO** (`type='AO'`) → `Non-Color`, packed/wired to `glTF Material Output → Occlusion`
    - **Base Color** (`type='DIFFUSE'`, `use_pass_color=True`, `use_pass_direct=False`, `use_pass_indirect=False`) → `sRGB`
    - **Roughness** (`type='ROUGHNESS'`) → `Non-Color`
    - **Metallic** (`type='EMIT'` proxy route, then restored!) → `Non-Color`
    - **Normal** (`type='NORMAL'`, `normal_space='TANGENT'`) → `Non-Color` → `ShaderNodeNormalMap`
  - **Strip procedural graph after bake** and rebuild a pure flat glTF-safe `Principled BSDF` (`ShaderNodeTexImage` nodes ONLY — zero `Noise`/`Bevel`/`Mix`/`ColorRamp` left behind!).
  - Export `.glb` with `export_apply=True` (bakes Bevel + WeightedNormal into exported geometry!), `export_yup=True`, `export_texcoords=True`, `export_normals=True`, `export_materials='EXPORT'`, `export_image_format='AUTO'`.
  - Keep **exact object/mesh names** intact for 7/7 component mapping in Web, Mobile & Unity!
- **Designer:** Subtle, realistic industrial wear — slight bare-steel glint along exposed casting corners (`wear_strength=0.35`, never cartoon-scratched), authentic per-machine OEM enamel colors, matte rubber gaskets, brushed stainless shafts, copper coils, and dark recessed bolt pockets.
- **DX lead:** Clear CLI flags (`--model`, `--size`, `--hero-size`, `--bevel-width`, `--no-auto-scale-bevel`, `--edge-mode`, `--ao-samples`, `--input-dir`, `--out-dir`) and progress logs per mesh/slot/pass.

### Alternatives considered
- **Baking everything onto one shared UV atlas per machine:** Can save texture count, but loses sharp texel density on large hero casings and breaks per-material-slot reuse/inspection. Per-material-slot baking hits the exact requested architecture.
- **Exporting `ShaderNodeBevel` / `Pointiness` directly without baking:** Silently dropped by Blender's glTF 2.0 exporter — renders flat in both Three.js and Unity `glTFast`.

### Trade-offs
- Cycles baking `1024`/`2048` × 5 passes per material slot takes roughly **1–3 min per machine on CPU** (faster with GPU/CUDA/OptiX if available).
- `export_apply=True` with `BEVEL` (`segments=2`) increases triangle count slightly (still well within WebGL/Unity budgets thanks to angle limit `30°` + `use_clamp_overlap=True`).

### What can't be undone
- **Nothing:** Writes to `assets-pipeline/textured/` by default (does not overwrite `assets-pipeline/originals/` or `frontend/public/assets/models/` until you verify & copy/sync).

### What's still uncertain
- Verification inside Blender itself (`bpy` execution) cannot run if Blender is not installed in this sandbox — we will verify Python syntax cleanly via `python -m py_compile scripts/blender-pbr-upgrade.py` and clearly note the exact local command to execute in Blender.

---

## Review record
- **Second-model autoplan read:** Not run (Windows sandbox blocks Git Bash `msys-2.0.dll` with `0xC0000022`). Proceeding directly to owner approval with full disclosure.
