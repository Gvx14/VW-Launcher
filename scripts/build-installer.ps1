# Build the VW Launcher installer with Inno Setup.
# Requires Inno Setup 6 (ISCC.exe) on PATH or in a standard install location.

$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

Write-Host "Building app (no bundle)..."
npm run tauri build -- --no-bundle

# Locate ISCC.exe
$iscc = $null
$cmd = Get-Command ISCC.exe -ErrorAction SilentlyContinue
if ($cmd) { $iscc = $cmd.Source }
if (-not $iscc) {
    $candidates = @(
        "C:\Program Files (x86)\Inno Setup 6\ISCC.exe",
        "C:\Program Files\Inno Setup 6\ISCC.exe",
        "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
    )
    $iscc = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $iscc) {
    throw "ISCC.exe not found. Install Inno Setup 6 (https://jrsoftware.org/isinfo.php)."
}

Write-Host "Compiling installer with $iscc ..."
& $iscc "src-tauri\inno\installer.iss"
if ($LASTEXITCODE -ne 0) { throw "Inno Setup compile failed." }

Write-Host "Installer built: src-tauri\target\release\bundle\inno\VW.Launcher_1.0.2_x64-setup.exe"