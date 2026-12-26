<#
.SYNOPSIS
    Registers the user-scope `indusxr://` deep-link protocol on Windows (HKCU — no admin required)
    so clicking "Open Unity desktop app" in the browser launches a built IndusXR.exe directly.

.USAGE
    .\scripts\register-unity-protocol.ps1 -ExePath "C:\path\to\IndusXR.exe"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$ExePath
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $ExePath -PathType Leaf)) {
  Write-Error "Executable not found: $ExePath"
  exit 1
}

$fullExe = [System.IO.Path]::GetFullPath($ExePath)
$baseKey = 'HKCU:\Software\Classes\indusxr'

New-Item -Path $baseKey -Force | Out-Null
Set-ItemProperty -Path $baseKey -Name '(default)' -Value 'URL:IndusXR Unity XR Protocol'
Set-ItemProperty -Path $baseKey -Name 'URL Protocol' -Value ''

$iconKey = "$baseKey\DefaultIcon"
New-Item -Path $iconKey -Force | Out-Null
Set-ItemProperty -Path $iconKey -Name '(default)' -Value "`"$fullExe`",1"

$cmdKey = "$baseKey\shell\open\command"
New-Item -Path $cmdKey -Force | Out-Null
Set-ItemProperty -Path $cmdKey -Name '(default)' -Value "`"$fullExe`" `"%1`""

Write-Host "Registered indusxr:// protocol -> $fullExe"
Write-Host "Tip: In Unity Editor Play Mode, no .exe is needed — IndusXRBootstrapper auto-polls /api/unity/latest-session."
