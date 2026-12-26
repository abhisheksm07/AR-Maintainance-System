<#
.SYNOPSIS
    Downloads free CC0 1K HDRI lighting maps (Poly Haven) for Three.js RGBELoader
    AND free CC0 1K PBR texture sets (ambientCG) for Blender UV/AO texturing.
#>
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$hdriDir = Join-Path $root 'frontend\public\assets\hdri'
$texDir  = Join-Path $root 'assets-pipeline\textures'
New-Item -ItemType Directory -Force -Path $hdriDir | Out-Null
New-Item -ItemType Directory -Force -Path $texDir | Out-Null

# 1. Poly Haven CC0 1K HDRIs (for Three.js RGBELoader + PMREMGenerator)
$hdris = @(
  @{ Name = 'studio_small_09_1k.hdr';   Url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_09_1k.hdr' },
  @{ Name = 'machine_shop_02_1k.hdr';   Url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/machine_shop_02_1k.hdr' },
  @{ Name = 'sunflowers_puresky_1k.hdr'; Url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/sunflowers_puresky_1k.hdr' }
)

foreach ($h in $hdris) {
  $out = Join-Path $hdriDir $h.Name
  Write-Host "Downloading HDRI: $($h.Name) ..."
  curl.exe -sSL -m 60 -o $out $h.Url
  if ((Test-Path $out) -and (Get-Item $out).Length -gt 100000) {
    $mb = [math]::Round((Get-Item $out).Length / 1MB, 2)
    Write-Host "  OK: $($h.Name) ($mb MB)"
  } else {
    Write-Warning "Failed or tiny file for $($h.Name) — check URL or network."
  }
}

# 2. ambientCG CC0 1K PBR Texture ZIPs (Color, NormalGL, Roughness, Metalness)
$sets = @(
  @{ Folder = 'cast_iron';      Id = 'Metal049A' },
  @{ Folder = 'brushed_steel';  Id = 'Metal027' },
  @{ Folder = 'copper';         Id = 'Metal032' },
  @{ Folder = 'painted_metal';  Id = 'PaintedMetal015' },
  @{ Folder = 'rubber';         Id = 'Rubber004' }
)

foreach ($s in $sets) {
  $targetFolder = Join-Path $texDir $s.Folder
  New-Item -ItemType Directory -Force -Path $targetFolder | Out-Null
  $zipUrl = "https://ambientcg.com/get?file=$($s.Id)_1K-JPG.zip"
  $zipPath = Join-Path $texDir "$($s.Id)_1K-JPG.zip"
  Write-Host "Downloading PBR set: $($s.Id) -> $($s.Folder) ..."
  curl.exe -sSL -m 90 -o $zipPath $zipUrl
  if ((Test-Path $zipPath) -and (Get-Item $zipPath).Length -gt 50000) {
    Expand-Archive -Path $zipPath -DestinationPath $targetFolder -Force
    Remove-Item $zipPath -Force
    Write-Host "  OK: extracted to assets-pipeline/textures/$($s.Folder)"
  } else {
    Write-Warning "Failed downloading $($s.Id) ($zipUrl)."
  }
}

Write-Host "`nDone! All HDRIs and PBR texture sets are CC0 (free for commercial & academic use)."
Write-Host "Next: winget install --id BlenderFoundation.Blender -e"
Write-Host "Then: & 'C:\Program Files\Blender Foundation\Blender 4.3\blender.exe' --background --python scripts/blender-pbr-upgrade.py"
