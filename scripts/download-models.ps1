<#
.SYNOPSIS
    Downloads the 6 expanded Engine-X (engx3d.com, CC BY-NC 4.0) GLB CAD assets
    for MACHINE-005..010 into frontend/public/assets/models/.
#>
$ErrorActionPreference = 'Stop'
$dest = Join-Path $PSScriptRoot '..\frontend\public\assets\models'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$models = @(
  @{ Slug = 'plate-heat-exchanger'; File = 'plate_heat_exchanger.glb' },
  @{ Slug = 'hydraulic-cylinder';   File = 'hydraulic_cylinder.glb' },
  @{ Slug = 'planetary-gearbox';    File = 'planetary_gearbox.glb' },
  @{ Slug = 'gate-valve';           File = 'gate_valve.glb' },
  @{ Slug = 'alternator';           File = 'synchronous_alternator.glb' },
  @{ Slug = 'turbocharger';         File = 'turbocharger.glb' }
)

foreach ($m in $models) {
  $pageUrl = "https://engx3d.com/3d-models/$($m.Slug)"
  $outPath = Join-Path $dest $m.File
  Write-Host "Fetching link from $pageUrl ..."
  $html = curl.exe -sL -m 20 $pageUrl
  $match = [regex]::Match($html, 'href="([^"]*\.glb[^"]*)"')
  if (-not $match.Success) {
    Write-Warning "Could not find .glb link on $pageUrl — skipping $($m.File)"
    continue
  }
  $glbPath = $match.Groups[1].Value
  $glbUrl = if ($glbPath.StartsWith('http')) { $glbPath } else { "https://engx3d.com$glbPath" }
  Write-Host "Downloading $glbUrl -> $($m.File)"
  curl.exe -sSL -m 120 -o $outPath $glbUrl

  # Validate glTF v2 magic header ('glTF')
  $bytes = [System.IO.File]::ReadAllBytes($outPath)
  $magic = [System.Text.Encoding]::ASCII.GetString($bytes, 0, 4)
  if ($magic -ne 'glTF') {
    Write-Warning "$($m.File) failed glTF header check (got '$magic')"
  } else {
    $mb = [math]::Round($bytes.Length / 1MB, 2)
    Write-Host "  OK: $($m.File) ($mb MB)"
  }
}
Write-Host "Done. Credit Engine-X by Parth Parmar (engx3d.com) under CC BY-NC 4.0."
