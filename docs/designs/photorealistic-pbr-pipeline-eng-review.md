# Engineering Review: Photorealistic Materials, Textures & Tool Pipeline

**Target:** `frontend/public/assets/models/*.glb` (all 10 Engine-X assets), `frontend/src/data/pbrMaterials.js`, `frontend/src/components/InductionMotor3DViewer.jsx`
**Status:** Plan only — **no edits made** per user instruction ("use proper tools dont edit by urself").

## 0. Scope Challenge
The assets still look cartoonish/plastic even after switching to `MeshPhysicalMaterial` with procedural `CanvasTexture` bump maps. Before touching any shader again, we audited the actual `.glb` binaries.

## 1. Verified Root-Cause Findings (100% Proven)

- `[CRITICAL] (confidence: 10/10)` `frontend/public/assets/models/*.glb` — **Every single primitive in all 10 GLB models has ZERO UV coordinates (`TEXCOORD_0 = 0/650`) and ZERO embedded textures (`tex = 0`).**
  - Direct binary audit output:
    - `centrifugal_process_pump.glb`: `UV=0/31 NORM=31/31 tex=0`
    - `electric_induction_motor.glb`: `UV=0/40 NORM=40/40 tex=0`
    - `gate_valve.glb`: `UV=0/48 NORM=48/48 tex=0`
    - `gearbox_assy.glb`: `UV=0/51 NORM=51/51 tex=0`
    - `hydraulic_cylinder.glb`: `UV=0/40 NORM=40/40 tex=0`
    - `planetary_gearbox.glb`: `UV=0/55 NORM=55/55 tex=0`
    - `plate_heat_exchanger.glb`: `UV=0/201 NORM=201/201 tex=0`
    - `rotary_screw_compressor.glb`: `UV=0/62 NORM=62/62 tex=0`
    - `synchronous_alternator.glb`: `UV=0/57 NORM=57/57 tex=0`
    - `turbocharger.glb`: `UV=0/65 NORM=65/65 tex=0`
  - **Consequence:** Every `bumpMap` in `frontend/src/data/pbrMaterials.js` is **silently ignored by Three.js** because `TEXCOORD_0` doesn't exist! That is why every single part renders as a flat, solid plastic-looking color.
- `[CRITICAL] (confidence: 10/10)` `frontend/src/components/InductionMotor3DViewer.jsx` — **Synthetic `RoomEnvironment` instead of a real HDRI environment map.**
  - `RoomEnvironment` renders 7 flat white rectangle boxes; metals reflect soft grey gradients instead of real industrial highlights, dark contrast bands, and shop-floor color bounce.
- `[CRITICAL] (confidence: 9/10)` `frontend/public/assets/models/*.glb` — **No baked Ambient Occlusion (AO), crevice grime, or beveled edge highlights.**
  - Even with UV textures, raw CAD exports have razor-sharp 90° edges and zero dark contact occlusion inside cooling fins, bolt heads, and gear teeth.

## 2. Proper Industry-Standard Tool Pipeline (Zero Hand-Coded Textures)

### Step A — Authoring & UV / Texture / AO Baking (Pick **Blender** — free, industry standard)
1. **Install Blender** (currently not installed on this machine) + **BlenderKit add-on** (free tier).
2. **Import each `.glb`**, preserve exact object names (`Motor shaft`, `Stator coil 1`, etc. so `machine3DConfig.js` mappings continue to work **untouched**).
3. **Generate real UVs:** *Smart UV Project* or *Cube Projection* at real-world scale (`Scale to Bounds` off, uniform texel density) → writes real `TEXCOORD_0` onto every primitive.
4. **Apply real photographed 2K PBR textures** (Albedo + Normal + Roughness + Metalness + AO) from CC0 libraries:
   - **Poly Haven (`polyhaven.com/textures`)** — photographed cast iron, painted metal, brushed steel, aluminum, rubber, copper
   - **ambientCG (`ambientcg.com`)** — `Metal027`/`Metal032` (brushed steel), `PaintedMetal015` (industrial blue/yellow enamel), `Rubber004` (seals/belts/hoses), `Metal049A` (cast/machined iron)
   - **BlenderKit** (inside Blender GUI — drag-and-drop materials with edge wear & dust/grime!)
5. **Bake real realism into the mesh:**
   - **Ambient Occlusion (AO) bake** → darkens cooling fin valleys, bolt recesses, gear roots, and bearing seats (single biggest jump from "cartoon" to "photorealistic"!).
   - Optional **Bevel shader node → Normal map bake** so sharp CAD corners catch real specular glints.
6. **Export clean glTF 2.0 `.glb`** with embedded PBR textures (`Include: Selected Objects`, `Format: glTF Binary`, `Materials: Export`, `+Y Up`, preserve node names!).

### Step B — Official Khronos Optimization Pipeline (`@gltf-transform/cli` + `gltf.report`)
Instead of shipping huge uncompressed 20 MB GLBs:
1. Run **`@gltf-transform/cli`**:
   - `dedup` + `weld` (clean CAD geometry & merge duplicate materials)
   - `webp` or `ktx2` (ETC1S/UASTC) texture compression (cuts 4K/2K textures by 70–90%)
   - `meshopt` or `draco` geometry compression (shrinks the `8.67 MB` Heat Exchanger & `5.46 MB` Gearbox down to ~1–2 MB for fast mobile WebAR!)
2. Visually inspect & verify in **`gltf.report`** (drag-and-drop in browser, no code) — confirms `TEXCOORD_0 > 0`, valid PBR textures, real HDRI reflections, and mobile triangle/VRAM budget.

### Step C — Real HDRI Lighting in Three.js (`RGBELoader` — no hand-tuned boxes)
- Download **2–3 free CC0 `.hdr` files (1K)** from **Poly Haven (`polyhaven.com/hdris`)**:
  - `studio_small_09_1k.hdr` (Studio preset)
  - `machine_shop_02_1k.hdr` or `industrial_workshop_foundry_1k.hdr` (Shop Floor preset)
  - `autoshop_01_1k.hdr` / `sunflowers_puresky_1k.hdr` (Daylight preset)
- Replace `RoomEnvironment` in `InductionMotor3DViewer.jsx` with `RGBELoader` loading the real `.hdr` into `PMREMGenerator` — instant photographic metal reflections!
- **Optional Post-Processing (`three/examples/jsm/postprocessing`):** subtle `N8AO` / `SSAO` screen-space ambient occlusion + crisp contact shadow for real grounding.

### Step D — No-Code Alternatives (if you don't want to open Blender manually)
- **Blender MCP (`ahujasid/blender-mcp`)** — once Blender is installed, connect it to `opencode` / Antigravity and let the agent run UV unwrap + Poly Haven material assignment + AO bake + `.glb` export inside Blender from prompts.
- **Material Maker** (free open-source visual node PBR generator) or **Adobe Substance 3D Sampler** (photo → real PBR maps).
- **Replace hero assets directly** with pre-textured, real-UV PBR scans/models from **Sketchfab** (filter: *Downloadable → Free → PBR Textured*), **Poly Haven**, or **Mint (`mint.gg`, CC0)**.

## 3. Data Flow & Preservation Rules
- **Hard invariant:** preserve every GLB node name (e.g., `Motor frame`, `Stator coil 1`, `Impeller blade 1`, `Sun gear (18 teeth)`) during Blender import/export and `@gltf-transform` passes so `machine3DConfig.js`'s **7/7 mapping on all 10 machines** continues working without code changes!
- **Validation gate:** re-run our GLB binary audit script after re-export — must show **`UV = prims/prims` (`100%`)** and **`tex > 0`** on every model, and `Total errors: 0` on the 7/7 component-key audit.

## 4. Failure Modes & Risks
- **Blender strips or renames nodes** if exported with *Apply Modifiers → Join* — export with individual named objects intact (`disable Join`).
- **VRAM bloat on mobile WebAR:** 10 × uncompressed 4K texture sets crash mobile Safari. Cap embedded textures at **1024 px** (2048 px max for hero motor/pump) and compress to **WebP/KTX2**.
- **License check:** Poly Haven & ambientCG are **CC0** (zero restriction). Engine-X geometry remains **CC BY-NC 4.0** (credit required).

## 5. Decisions Before Acting
- **D1 — Realism approach:**
  - `D1a` *(recommended)*: **Install Blender + BlenderKit + Poly Haven HDRIs/textures** → UV-unwrap, assign real 2K PBR textures + AO bake inside Blender (manually or via **Blender MCP**), optimize with **`@gltf-transform/cli`**, and swap `RoomEnvironment` for real `.hdr` lighting in Three.js.
  - `D1b`: **Quickest zero-Blender code bridge** — add a **Real HDRI (`RGBELoader`)** + **auto-triplanar / box-projected UV generation script** (using `gltf-transform`/Node) + real **CC0 Poly Haven 1K PBR textures** (Albedo + Normal + Roughness) *without* waiting for Blender/AO baking. Faster (gets real textures onto the meshes immediately), though Blender AO baking looks noticeably better.
  - `D1c`: **Source replacement pre-textured GLBs** from Sketchfab / Mint / Meshy for the 3–4 hero machines instead of re-texturing Engine-X CAD models.
- **D2 — Optimization tool:**
  - `D2a` *(recommended)*: Add **`@gltf-transform/cli`** pipeline script (`scripts/optimize-models.mjs`) to verify UVs, compress textures (WebP/KTX2), and apply Meshopt compression so WebAR stays fast.
  - `D2b`: Leave `.glb` files uncompressed.
- **D3 — Real-time Ambient Occlusion in viewer:**
  - `D3a` *(recommended)*: Keep **Blender-baked AO** in the textures (fast 60 fps on phones) + real HDRI; skip heavy runtime SSAO pass.
  - `D3b`: Add runtime post-processing `SSAO` / `N8AO` pass (looks deeper on desktop GPUs, costs FPS on mobile WebAR).
