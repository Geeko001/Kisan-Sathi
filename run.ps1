# Kisan Sathi — one-command demo (no Docker). Windows PowerShell.
# Builds frontend + backend, starts the app at http://localhost:8000
$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
Set-Location $root

$port = if ($env:PORT) { $env:PORT } else { '8000' }
$env:PORT = $port
$env:WEB_DIST = Join-Path $root 'frontend\dist'
if (-not $env:DATABASE_URL) {
    $env:DATABASE_URL = "sqlite:$(Join-Path $root 'data\kisan_sathi.db')"
}

Write-Host '== Kisan Sathi ==' -ForegroundColor Green
Write-Host '[1/3] Building frontend…'
Push-Location (Join-Path $root 'frontend')
npm.cmd install
npm.cmd run build
Pop-Location

Write-Host '[2/3] Building backend…'
cargo build --release --manifest-path (Join-Path $root 'backend\Cargo.toml')

Write-Host "[3/3] Starting app at http://localhost:$port"
Write-Host 'Ctrl+C to stop.'
cargo run --release --manifest-path (Join-Path $root 'backend\Cargo.toml')
