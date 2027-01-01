# Backup Policy & Procedures

Regulatory authorities (Egyptian Drug Authority / Ministry of Health) mandate complete data preservation for pharmaceutical transactions and scheduled medicine logs.

---

## 1. Automated Daily Backups
The system includes an automated backup utility that:
1. Performs consistent, atomic database dumps using `pg_dump` with `--clean --if-exists --no-owner`.
2. Checks that the file is complete before keeping it.
3. Copies it to `BACKUP_COPY_DIR` (see `.env`) and checks that the copy is identical.
4. Removes backups older than 30 days, always keeping the newest 14.
5. Writes `backups\last_backup.json`; the application warns managers when the last good backup is older than 36 hours.

Backup files are not encrypted.

### Manual Backup Execution:
Double-click `scripts\windows\backup_database.bat` or run:
```powershell
.\scripts\windows\backup_database.ps1
```

### Scheduling Daily Backups:
Open PowerShell as Administrator and run:
```powershell
.\scripts\windows\schedule_daily_backup.ps1 -TaskTime "23:00"
```
This registers a high-priority scheduled task (`DrEmanAmeenPharmacy_DailyBackup`) in Windows Task Scheduler.

---

## 2. 3-2-1 Off-Site Backup Recommendation
> [!IMPORTANT]
> A backup on the same hard drive does not protect against physical hardware failure, fire, or theft.
> 
> **Recommended Practice:**
> - Keep daily backups in `.\backups`.
> - Set `BACKUP_COPY_DIR` in `.env` to a folder on a USB drive, another disk or a synchronised folder. Every backup is then copied there.
