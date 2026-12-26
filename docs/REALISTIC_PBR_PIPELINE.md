# Photorealistic PBR Pipeline (Blender + Poly Haven HDRI + Khronos glTF-Transform)

Why Engine-X `.glb` models looked cartoonish:
- Binary audit proved **`UV = 0/650` (`TEXCOORD_0` missing)** and **`textures = 0`** across all 10 models.
- Three.js silently ignores `bumpMap` / `normalMap` / `roughnessMap` / `map` when UVs don't exist.

## One-Time Tool Setup (Windows PowerShell)

```powershell
# 1. Install Blender (free GUI + headless CLI)
winget install --id BlenderFoundation.Blender -e

# 2. Install official Khronos glTF optimizer CLI
npm install -g @gltf-transform/cli

# 3. Download free CC0 1K HDRIs (Poly Haven) + CC0 1K PBR texture sets (ambientCG)
.\scripts\download-pbr-assets.ps1
```

## Generate Real UVs, Embedded PBR Textures & Optimized GLBs

```powershell
# 4. Run Blender headless script (preserves ALL exact node names for 7/7 component mapping!)
& "C:\Program Files\Blender Foundation\Blender 4.3\blender.exe" --background --python scripts\blender-pbr-upgrade.py -- --no-bake

# 5. Compress textures (WebP, 1024px max) + geometry (Meshopt) & audit UVs/textures
node scripts\optimize-models.mjs
```

*(Adjust `Blender 4.3` to whichever Blender version `winget` installs.)*

## Verify Anytime

```powershell
node scripts\optimize-models.mjs --audit-only
```

Every model should print **`UV=N/N  TEX>0  PASS`**, and `InductionMotor3DViewer.jsx` **automatically** detects both:
- Real `.hdr` HDRIs in `frontend/public/assets/hdri/` (via `RGBELoader`)
- Real embedded PBR textures in the exported `.glb` (bypassing the procedural fallback automatically!)

## Optional: Interactive Lookdev & AI Control
- Open any `.glb` in **Blender GUI** + install free **BlenderKit** add-on to drag-and-drop cast iron, edge wear, grime, and bake Cycles **Ambient Occlusion**.
- Drop any `.glb` into **`https://gltf.report`** in your browser to inspect UVs, PBR channels, lighting, and VRAM size with zero code.
