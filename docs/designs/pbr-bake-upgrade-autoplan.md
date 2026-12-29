# Upgrade `scripts/pbr-bake-gltf.mjs` — True 4-Channel Procedural PBR Pipeline

**Date:** 2026-12-29  
**Target:** [pbr-bake-gltf.mjs](../../scripts/pbr-bake-gltf.mjs) → all 10 active `.glb` models in `frontend/public/assets/models/` (backed up in `assets-pipeline/textured/` and synced to Unity `Assets/Models/`)  
**Engine compatibility:** Standard glTF 2.0 `metallicRoughness` — **Three.js `^0.160.0` `GLTFLoader`** & **Unity `glTFast` `6.22.0`** (zero unsupported extensions)

---

## ELI5

Right now, our 10 machine 3D models look a bit flat and plastic for four concrete reasons inside `scripts/pbr-bake-gltf.mjs`: the textures are small (`512×512`) and stretched wide, almost every painted/cast/rubber part reuses the exact same `Rubber004` bump map, the occlusion channel is completely blank (`255` everywhere, never bound), and glossy `clearcoat` sits on top of too many housings. This plan upgrades `pbr-bake-gltf.mjs` to synthesize crisp, **seamless tileable** `1024×1024` (with optional `2048×2048` hero casings) **4-channel PBR texture sets** via pure Node + `sharp` (no Blender needed): tonal-broken Base Color, true ORM (`R=AO`, `G=Roughness`, `B=Metallic`), tangent-space Normal map derived from each material's own procedural height field (orange-peel, brushed streaks, sand-cast, bead-blasted, rubber stipple, fine lathe rings), and bound crevice Occlusion — all strictly standard glTF 2.0 so Web, Mobile, and Unity match.

---

## Before → after

| Property | Before (`pbr-bake-gltf.mjs`) | After |
| --- | --- | --- |
| Texture resolution | `512×512` across all parts | **`1024×1024`** default; **`2048×2048`** hero casing tier (configurable via `--size` / `--hero-size`) |
| UV tiling & wrap mode | `tileSize = maxExtent * 0.22`, implicit sampler | Tighter **`tileSize = maxExtent * 0.11`** (2× crisper surface grain) + explicit `REPEAT` (`10497`) on `wrapS`/`wrapT` |
| Material micro-detail | All painted/cast/rubber parts share `Rubber004`; all metals share `Metal032` | **Distinct procedural seamless height fields** per material family (`sandcast_iron`, `painted_enamel`, `brushed_stainless`, `anodized_aluminum`, `vulcanized_rubber`, `machined_brass`, `copper_winding`, `chrome_mirror`, `inconel_cast`) |
| Base Color (`baseColorTexture`) | Single flat grain tint | OEM industrial hue + **multi-octave tonal breakup** (speckle, directional streak, subtle crevice grime / oil tint) — never flat |
| Metallic-Roughness (`metallicRoughnessTexture`) | Glossy `0.30–0.48` painted bodies + shared rubber roughness | Strictly `B = Metallic` (`1.0` bare metal, `0.0` paint/rubber), `G = Roughness` per physics (`0.30–0.45` brushed steel, `0.55–0.75` powder-coated cast iron, `0.85–0.95` matte rubber, `0.22–0.38` machined brass, `0.38–0.52` bead-blasted aluminum) |
| Normal (`normalTexture`) | Reused `Rubber004` / `Metal032` JPEGs | **Synthesized tangent-space GL normal map** (periodic Sobel gradient of each material's seamless height buffer; crisp orange-peel, brushed lines, sand-cast, stipple) |
| Occlusion (`occlusionTexture`) | Blank `R=255` and **never bound** | Height-derived crevice AO encoded in `R` (`0.68–1.0`) and **explicitly bound** via `mat.setOcclusionTexture(...)` |
| glTF factors & extensions | `clearcoat` on painted housings (plastic sheen!) | `baseColorFactor=[1,1,1,a]`, `metallicFactor=1.0`, `roughnessFactor=1.0` whenever maps are bound; **pure standard glTF 2.0 `metallicRoughness`** (no `KHR_materials_clearcoat` on matte/satin metals/housings so Web & Unity `glTFast` match) |
| Node names & CAD fixes | 7/7 mapped + `MACHINE-003` Belt guard `-52 mm` | **100% preserved** (zero node/mesh renames, `MACHINE-003` clearance intact) |

---

## Why it matters

- Micro-grain normals + physically accurate roughness breakup are what make industrial steel, powder-coated cast iron, and rubber catch real HDRI highlights instead of looking like smooth plastic toys.
- Binding real `occlusionTexture` + removing glossy clearcoat from powder-coated housings adds immediate depth and realism across **all 10 machines**.
- Keeping strictly standard glTF 2.0 `metallicRoughness` guarantees zero rendering drift between **Three.js `^0.160.0`**, **Mobile WebView**, and **Unity `glTFast` `6.22.0`**.

---

## What caused this work

User requested `/gstack-autoplan` to upgrade `scripts/pbr-bake-gltf.mjs` (no Blender required) so all 10 `.glb` machinery models gain crisp, realistic 4-channel PBR textures valid for both Three.js and Unity `glTFast`.

---

## Big decisions

1. **D1 — Texture resolution & asset size balance**
   - **`d1a` (recommended):** **`1024×1024`** for standard materials + **`2048×2048`** for primary hero casings (`body_*`), JPEG `q=88` (`baseColor`), `q=86` (`orm`), `q=92` (`normal` or lossless PNG if needed). Crisp close-up grain while keeping mobile/web load times reasonable.
   - `d1b`: **`1024×1024`** uniformly for every material (smallest download, fastest bake).
   - `d1c`: **`2048×2048`** uniformly for every material (sharpest pixels, largest `.glb` files — can double/triple mobile download size).

2. **D2 — Remove `KHR_materials_clearcoat` for pure Three.js + Unity `glTFast` parity**
   - **`d2a` (recommended):** Remove `KHR_materials_clearcoat` from all solid industrial parts (keep **pure standard glTF 2.0 `metallicRoughness`** everywhere; keep `BLEND` + `doubleSided` only for fluids/glass). Eliminates the plastic gloss shell and ensures 1:1 Web/Mobile/Unity rendering.
   - `d2b`: Keep subtle clearcoat (`0.15–0.35`) only on safety guards, red handwheels, and glass/fluids (retains `KHR_materials_clearcoat` extension).

3. **D3 — Normal map encoding format**
   - **`d3a` (recommended):** **High-quality JPEG (`q=92`, `4:4:4` chroma subsampling off via `chromaSubsampling: '4:4:4'`)** for tangent-space normal maps — eliminates blocky `4:2:0` normal artifacts while keeping `.glb` files compact for Wi-Fi/mobile WebView.
   - `d3b`: Lossless **PNG** for tangent-space normal maps (zero compression artifacts, noticeably larger `.glb` payloads).

4. **D4 — Sync & verify downstream targets immediately after bake**
   - **`d4a` (recommended):** Bake all 10 GLBs into `frontend/public/assets/models/` + `assets-pipeline/textured/`, run `node scripts/optimize-models.mjs --audit-only` + `node scripts/validate-all-machines.mjs`, sync all 10 GLBs to Unity (`node scripts/sync-machines-to-unity.mjs`), and rebuild `frontend`. *(Does **not** touch `assets-pipeline/originals/`!)*
   - `d4b`: Bake into `frontend/public/assets/models/` only (skip Unity sync until you inspect the web render first).

**Bigger outcome (recommended off):** Optional baked **per-vertex ambient occlusion** (ray-casted against each machine's own triangles in pure Node) for true macro contact shadows inside motor cooling fins and bolt recesses. Cool v2 upgrade, noticeably slower bake time — not needed to ship crisp 4-channel PBR maps today.

---

## Implementation plan

### Single-pass reviews
- **CEO:** Pure Node + `sharp` pipeline gives immediate visual leap across all 10 machines on Web, Mobile, and Unity with zero new dependencies and zero Blender install required.
- **Engineer:** Build a small, deterministic, **periodic (seam-free toroidal)** procedural height-field generator (`valueNoise2DPeriodic` + `fbmPeriodic` + directional streak / stipple / concentric-ring kernels) right inside `scripts/pbr-bake-gltf.mjs`:
  - Wrap-around indices `(x % size + size) % size` guarantee **zero visible tiling seams** when box-projected across large housings.
  - Periodic Sobel operator produces unit-length tangent-space OpenGL normals (`+X right, +Y up, +Z out`) normalized strictly to `[0, 255]`.
  - Height-derived crevice AO fills `orm.R` (`0.68–1.0`) and binds `mat.setOcclusionTexture(...)` with `setStrength(0.65)`.
  - `metallicRoughnessTexture` packs `R = AO`, `G = Roughness`, `B = Metallic` and forces `mat.setMetallicFactor(1.0)` + `mat.setRoughnessFactor(1.0)` so glTF factors never wash out the texture maps!
  - `baseColorTexture` applies multi-octave tonal breakup + subtle directional/dirt tint around the authentic OEM color and forces `mat.setBaseColorFactor([1, 1, 1, alpha])`.
  - Every bound `TextureInfo` gets `setWrapS(10497)` and `setWrapT(10497)` (`REPEAT`).
  - Deterministic PRNG seeded by `preset.key` so re-running the bake yields reproducible `.glb` bytes.
- **Designer:** Updated physically accurate industrial material ranges:
  - `body_*` (powder-coated cast iron / enamel): `metallic: 0.0`, `roughness: 0.55–0.75`, crisp orange-peel grain + subtle tonal dirt breakup.
  - `accent_*` (painted steel end-shields / covers / tanks): `metallic: 0.08`, `roughness: 0.42–0.60`, fine painted micro-peel.
  - `stand_cast_iron` (raw/matte cast iron base): `metallic: 0.15`, `roughness: 0.65–0.85`, heavy sand-cast dimple + crevice grime.
  - `stainless_machined` (brushed stainless shafts, gears, impellers, plates): `metallic: 1.0`, `roughness: 0.30–0.45`, linear anisotropic brushed streaks.
  - `aluminum_cast` (bead-blasted / anodized aluminum housings): `metallic: 0.92`, `roughness: 0.38–0.54`, fine satin bead-blast stipple.
  - `bronze_brass` (machined brass/bronze valves, bushings, washers): `metallic: 1.0`, `roughness: 0.22–0.38`, fine turned lathe rings.
  - `copper_winding` (enameled copper coils/windings): `metallic: 0.95`, `roughness: 0.22–0.38`, fine wire-ridge ribbing.
  - `rubber_matte` (vulcanized gaskets, belts, hoses, seals): `metallic: 0.0`, `roughness: 0.85–0.95`, crisp pebbled stipple.
  - `chrome_mirror` (piston rods, bearing races): `metallic: 1.0`, `roughness: 0.08–0.18`, ultra-fine polish micro-scratches.
  - `fastener_dark_steel` (black-oxide bolts/nuts/studs): `metallic: 0.90`, `roughness: 0.36–0.52`, subtle machined grain.
  - `inconel_cast` (heat-oxidized exhaust/turbine housings): `metallic: 0.72`, `roughness: 0.62–0.82`, heavy rough cast texture + subtle soot variation.
- **DX lead:** Keep CLI flags clear (`--size 1024`, `--hero-size 2048`, `--tile-scale 0.11`, `--dry-run`) and print per-model size delta, resolution tier, `UV=N/N`, `MAT`, `TEX`, and bound map check (`AO`/`MR`/`NRM`/`COL`).

### Alternatives considered
- **Downloading more `ambientCG` texture packs:** Blocked by sandbox offline network AND risks introducing mismatched decals/logos like `PaintedMetal015` (`"SECTOR 4B"`). Deterministic procedural seamless height fields give **100% clean, material-exact, infinitely tileable** maps offline in seconds!
- **Blender Cycles baking:** Requires installing Blender locally and takes much longer. Pure Node + `@gltf-transform/core` + `sharp` runs right here in `<30 s`.

### Trade-offs
- Larger `.glb` payloads (`~2×` to `3×` current `512px` sizes, especially `plate_heat_exchanger.glb` if `hero-size 2048` is used — we'll measure & report exact MB per machine!).
- Pure `metallicRoughness` without `clearcoat` removes the artificial plastic lacquer look on painted bodies, making them look far more like real factory equipment.

### What can't be undone
- **Nothing:** Untouched source models stay permanently backed up in `assets-pipeline/originals/`, so you can re-bake at any resolution or revert in seconds with `git checkout`.

### What's still uncertain
- Exact `.glb` file sizes after moving to `1024`/`2048` `4:4:4` JPEGs (we will measure and report every single machine's exact before/after MB immediately after baking!).
- Unity `6000.6.10f1` Play-Mode visual check still requires opening the Unity project locally with internet access for `glTFast`.

---

## Review record
- **Second-model autoplan read:** Not run (Windows sandbox blocks Git Bash `msys-2.0.dll` with `0xC0000022`). Proceeding directly to owner approval with full disclosure.
