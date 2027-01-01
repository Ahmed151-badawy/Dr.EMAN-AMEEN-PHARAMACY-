# Shared helpers. ASCII only: Windows PowerShell 5.1 misreads UTF-8 files without a BOM.

function Import-PharmacyEnv {
    param([string]$ProjectRoot)
    $envFile = Join-Path $ProjectRoot ".env"
    if (-not (Test-Path $envFile)) { return }
    foreach ($raw in Get-Content $envFile -Encoding UTF8) {
        $line = $raw.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line.Split("=", 2)
            if ($parts[0].Trim()) {
                [Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim().Trim('"').Trim("'"), "Process")
            }
        }
    }
}

function Write-BackupStatus {
    # Read by the API so the application can warn when backups stop working.
    param([string]$BackupDir, [bool]$Ok, [string]$File = "", [long]$Bytes = 0, [string]$Message = "", [bool]$SecondCopy = $false)
    $path = Join-Path $BackupDir "last_backup.json"
    $now = [DateTimeOffset]::Now.ToString("yyyy-MM-ddTHH:mm:sszzz")
    $lastOk = $null; $lastFile = $null
    if (Test-Path $path) {
        try { $old = Get-Content $path -Raw | ConvertFrom-Json; $lastOk = $old.last_success_at; $lastFile = $old.last_success_file } catch { }
    }
    if ($Ok) { $lastOk = $now; $lastFile = $File }
    $json = [ordered]@{
        last_attempt_at = $now; last_attempt_ok = $Ok; message = $Message
        last_success_at = $lastOk; last_success_file = $lastFile
        bytes = $Bytes; second_copy_ok = $SecondCopy
    } | ConvertTo-Json
    [IO.File]::WriteAllText($path, $json, (New-Object System.Text.UTF8Encoding($false)))
}

function Test-DumpComplete {
    # pg_dump writes a closing comment last, so its presence proves the file was not cut off.
    # (Get-Content -Tail is avoided: it can hang on a cut-off file with Arabic text.)
    param([string]$Path)
    $stream = [IO.File]::OpenRead($Path)
    try {
        $size = [int][Math]::Min(4096, $stream.Length)
        [void]$stream.Seek(-$size, [IO.SeekOrigin]::End)
        $buffer = New-Object byte[] $size
        $read = $stream.Read($buffer, 0, $size)
        return [Text.Encoding]::ASCII.GetString($buffer, 0, $read).Contains("PostgreSQL database dump complete")
    } finally { $stream.Dispose() }
}
