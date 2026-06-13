# QAForge — Start all services (Windows PowerShell)
# Run from repo root: .\scripts\start.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

Write-Host "`n=== QAForge Startup ===" -ForegroundColor Cyan

# 1. Docker Desktop
if (-not (docker info 2>$null)) {
  Write-Host "Starting Docker Desktop..." -ForegroundColor Yellow
  Start-Process "${env:ProgramFiles}\Docker\Docker\Docker Desktop.exe" -ErrorAction SilentlyContinue
  for ($i = 0; $i -lt 24; $i++) {
    if (docker info 2>$null) { break }
    Start-Sleep -Seconds 5
  }
  if (-not (docker info 2>$null)) {
    Write-Host "Docker not ready. Start Docker Desktop manually and re-run." -ForegroundColor Red
    exit 1
  }
}

# 2. Environment
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path apps\api\.env)) {
  "DATABASE_URL=postgresql://qaforge:qaforge_secret@localhost:5433/qaforge?schema=public" | Out-File apps\api\.env -Encoding utf8
}

# 3. Infrastructure
Write-Host "Starting Postgres, Redis, Ollama..." -ForegroundColor Yellow
docker compose up -d postgres redis ollama

Write-Host "Waiting for Postgres..." -ForegroundColor Yellow
Start-Sleep -Seconds 8

# 4. Database
Write-Host "Setting up database..." -ForegroundColor Yellow
pnpm db:generate
pnpm db:push
pnpm db:seed

# 5. Ollama model (skip if already pulled)
$models = docker exec qaforge-ollama ollama list 2>$null
if ($models -notmatch "llama3") {
  Write-Host "Pulling llama3 model (this may take 10-20 min)..." -ForegroundColor Yellow
  docker exec qaforge-ollama ollama pull llama3
}

Write-Host "`n=== Start dev servers in separate terminals ===" -ForegroundColor Green
Write-Host "  Terminal 1: pnpm dev:api"
Write-Host "  Terminal 2: pnpm dev:web"
Write-Host "`nThen open: http://localhost:3000/ai"
Write-Host "API docs:    http://localhost:3001/v1/docs"
Write-Host "Demo Project ID: 00000000-0000-0000-0000-000000000001`n"
