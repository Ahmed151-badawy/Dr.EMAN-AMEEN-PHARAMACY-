# Upgrading an installed pharmacy to this version

Do this after closing time. Keep the PC on and do not skip the first step.

1. **Back up with the new script.** From the new version's folder, or after copying its `scripts\windows` folder over the old one, start the system and run `scripts\windows\backup_database.bat`. Copy the file from `backups` to a USB drive.
   The old `restore_database` script damages Arabic text. Never use it.
2. **Replace the program files.** First delete the old folders `app`, `alembic`, `frontend`, `scripts`, `tests` and `docs`, then copy the new version in. Copying over them leaves old files behind and the new version will not build. Keep `.env` and `backups`. If the folder came from git, `git pull` does all of this.
3. In `.env`, set `BACKUP_COPY_DIR` to a folder on a USB drive or another disk.
4. Run `scripts\windows\start_pharmacy.bat`. It builds the new version, saves the data once more and updates the database.
5. Run `scripts\windows\schedule_daily_backup.bat` **as administrator**. It points the nightly backup to this folder and removes the older task.
6. Run `docker compose exec -T api python scripts/check_data.py` and read what it lists.
7. Everyone signs in again.

## What people will notice

- Cashiers need a manager's approval for a discount above 5%, and no longer see cost prices.
- Prescription medicines ask the seller to confirm that the prescription was checked.
- New passwords need at least 8 characters. Existing ones keep working.
- New screens: Cash Shifts, Stock Count, Insurance Claims and Activity Log.
- Supplier balances start at zero. Invoices imported from Excel are not counted, because nobody recorded whether they were paid. An administrator can enter each supplier's opening balance.
- Goods that come back damaged are no longer taken off the cost of sales, so profit falls by their cost.

## Going back

Put the old program files back and restore the backup from step 1 **with this version's** `restore_database.ps1`.
