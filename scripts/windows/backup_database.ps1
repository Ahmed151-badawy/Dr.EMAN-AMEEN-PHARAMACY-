# Dr. Eman Ameen Pharmacy - database backup.
# The dump is written inside the database container and copied out as a file. It never passes
# through a PowerShell pipe, which would re-encode it and can damage Arabic text.
param(
    [string]$BackupDir = "",
    [int]$RetentionDays = 30,
    [int]$KeepAtLeast = 14
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = (Resolve-Path "$ScriptDir\..\..").Path
Set-Location $ProjectRoot
. "$ScriptDir\common.ps1"
Import-PharmacyEnv $ProjectRoot

if ([string]::IsNullOrWhiteSpace($BackupDir)) { $BackupDir = Join-Path $ProjectRoot "backups" }
if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }

$name = "pharmacy_db_backup_$(Get-Date -Format 'yyyy-MM-dd_HH-mm-ss').sql"
$finalFile = Join-Path $BackupDir $name
$tempFile = "$finalFile.tmp"
$inside = "/tmp/pharmacy_backup.sql"

function Stop-Backup {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor Red
    if (Test-Path $tempFile) { Remove-Item $tempFile -Force }
    Write-BackupStatus -BackupDir $BackupDir -Ok $false -Message $Message
    exit 1
}

Write-Host "Backing up to $finalFile" -ForegroundColor Cyan

$db = docker compose ps -q db
if ($LASTEXITCODE -ne 0 -or -not $db) { Stop-Backup "The database is not running. Start the pharmacy system, then run the backup again." }

docker compose exec -T db sh -c "pg_dump -U `$POSTGRES_USER -d `$POSTGRES_DB --clean --if-exists --no-owner --encoding=UTF8 -f $inside"
if ($LASTEXITCODE -ne 0) { Stop-Backup "pg_dump failed (exit code $LASTEXITCODE)." }

docker compose cp "db:$inside" $tempFile
$copied = $LASTEXITCODE
docker compose exec -T db rm -f $inside
if ($copied -ne 0 -or -not (Test-Path $tempFile)) { Stop-Backup "The backup could not be copied out of the database container." }

# pg_dump writes this line last, so its presence proves the file is complete.
$complete = Get-Content $tempFile -Tail 12 | Where-Object { $_ -match "PostgreSQL database dump complete" }
if (-not $complete) { Stop-Backup "The backup file is incomplete." }

Move-Item $tempFile $finalFile -Force
$bytes = (Get-Item $finalFile).Length

# Second copy on another disk, USB drive or synchronised folder
$second = $false
$message = "Backup completed."
if ($env:BACKUP_COPY_DIR) {
    try {
        if (-not (Test-Path $env:BACKUP_COPY_DIR)) { New-Item -ItemType Directory -Path $env:BACKUP_COPY_DIR -Force | Out-Null }
        $target = Join-Path $env:BACKUP_COPY_DIR $name
        Copy-Item $finalFile $target -Force
        $second = (Get-FileHash $finalFile).Hash -eq (Get-FileHash $target).Hash
    } catch { $second = $false }
    if (-not $second) { $message = "Backup completed, but the second copy failed. Check BACKUP_COPY_DIR." }
} else {
    $message = "Backup completed. No second copy: BACKUP_COPY_DIR is not set."
}

# Remove old backups, but always keep the newest ones whatever their age
foreach ($dir in @($BackupDir, $env:BACKUP_COPY_DIR)) {
    if ($dir -and (Test-Path $dir)) {
        Get-ChildItem $dir -Filter "pharmacy_db_backup_*.sql" | Sort-Object LastWriteTime -Descending |
            Select-Object -Skip $KeepAtLeast | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$RetentionDays) } |
            Remove-Item -Force
    }
}

Write-BackupStatus -BackupDir $BackupDir -Ok $true -File $name -Bytes $bytes -Message $message -SecondCopy $second
Write-Host "[OK] $message ($bytes bytes)" -ForegroundColor Green
exit 0
