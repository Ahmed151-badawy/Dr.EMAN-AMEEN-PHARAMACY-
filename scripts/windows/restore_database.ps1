# Dr. Eman Ameen Pharmacy - database restore.
# The whole restore is one transaction: it either completes or leaves the current data as it was.
param(
    [string]$BackupFile = "",
    [switch]$Force = $false
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = (Resolve-Path "$ScriptDir\..\..").Path
if ($BackupFile) { $BackupFile = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($BackupFile.Trim('"').Trim("'")) }
Set-Location $ProjectRoot
. "$ScriptDir\common.ps1"
Import-PharmacyEnv $ProjectRoot

if (-not $BackupFile) { $BackupFile = (Read-Host "Path of the .sql backup to restore").Trim('"').Trim("'") }
if (-not $BackupFile -or -not (Test-Path $BackupFile)) { Write-Host "[ERROR] Backup file not found: $BackupFile" -ForegroundColor Red; exit 1 }
$complete = Get-Content $BackupFile -Tail 12 | Where-Object { $_ -match "PostgreSQL database dump complete" }
if (-not $complete) { Write-Host "[ERROR] This backup file is incomplete and cannot be restored." -ForegroundColor Red; exit 1 }

$db = docker compose ps -q db
if ($LASTEXITCODE -ne 0 -or -not $db) { Write-Host "[ERROR] The database is not running. Start the system first." -ForegroundColor Red; exit 1 }

if (-not $Force) {
    Write-Host "WARNING: all current data will be replaced by: $BackupFile" -ForegroundColor Yellow
    if ((Read-Host "Type 'yes' to continue").ToLower() -ne "yes") { Write-Host "Cancelled."; exit 0 }
}

Write-Host "[1/4] Saving the current data first..." -ForegroundColor Cyan
& "$ScriptDir\backup_database.ps1"
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] The safety backup failed, so nothing was restored." -ForegroundColor Red; exit 1 }

$inside = "/tmp/pharmacy_restore.sql"
Write-Host "[2/4] Copying the backup into the database container..." -ForegroundColor Cyan
docker compose cp $BackupFile "db:$inside"
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Could not copy the backup into the container." -ForegroundColor Red; exit 1 }

Write-Host "[3/4] Restoring..." -ForegroundColor Cyan
docker compose stop api
# Starting from an empty schema lets an older backup be restored over a newer database structure.
docker compose exec -T db sh -c "psql -q -o /dev/null -U `$POSTGRES_USER -d `$POSTGRES_DB -v ON_ERROR_STOP=1 --single-transaction -c 'DROP SCHEMA public CASCADE' -c 'CREATE SCHEMA public' -f $inside"
$restored = $LASTEXITCODE
docker compose exec -T db rm -f $inside
docker compose start api
if ($restored -ne 0) {
    Write-Host "[ERROR] The restore failed and was rolled back. The current data is unchanged." -ForegroundColor Red
    exit 1
}

Write-Host "[4/4] Updating the database structure to this version..." -ForegroundColor Cyan
docker compose exec -T api alembic upgrade head
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Data was restored, but the structure update failed." -ForegroundColor Red; exit 1 }
Write-Host "[OK] Database restored." -ForegroundColor Green
exit 0
