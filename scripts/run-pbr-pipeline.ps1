<#
.SYNOPSIS
    Runs the full IndusXR photorealistic PBR upgrade pipeline in one step:
      1. Auto-locates installed Blender (4.x / 5.x)
      2. Generates real UVs + embeds tinted ambientCG PBR maps (Color/Roughness/Metallic/Normal/AO)
      3. Optimizes all 10 GLBs with @gltf-transform/cli (WebP 1024px + Meshopt) and audits UV/TEX
      4. Syncs the upgraded photorealistic GLBs straight into Unity Assets/Models/

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\scripts\run-pbr-pipeline.ps1
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# 1. Locate Blender automatically
$blenderExe = $null
$onPath = Get-Command blender -ErrorAction SilentlyContinue
if ($onPath) {
  $blenderExe = $onPath.Source
} else {
  $candidates = Get-ChildItem -Path 'C:\Program Files\Blender Foundation' -Filter 'blender.exe' -Recurse -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending
  if ($candidates) { $blenderExe = $candidates[0].FullName }
}

if (-not $blenderExe) {
  Write-Error "Blender is not installed yet. Install it first via: choco install blender -y   (or download from https://www.blender.org/download/)"
  exit 1
}

Write-Host "`n[1/3] Running Blender headless PBR texturing: $blenderExe"
& $blenderExe --background --python (Join-Path $root 'scripts\blender-pbr-upgrade.py')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n[2/3] Optimizing & auditing GLBs with @gltf-transform/cli ..."
node (Join-Path $root 'scripts\optimize-models.mjs')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n[3/3] Syncing upgraded photorealistic GLBs into Unity Assets/Models/ ..."
node (Join-Path $root 'scripts\sync-machines-to-unity.mjs')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nALL DONE! Refresh the browser AND click 'IndusXR -> Sync All 10 Machines' in Unity to see the textured models."
