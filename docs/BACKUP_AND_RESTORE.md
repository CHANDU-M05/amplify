# AMPLIFY — Backup & Restore Procedure

## Automated Online Backups

AMPLIFY uses SQLite's online backup API (`sqlite3.Connection.backup`) so snapshots taken while the application is running are transactionally consistent.

- **Trigger via UI:** Open **Settings → Export & Backup → Create SQLite Backup**.
- **Trigger via API:** `POST /api/backup` (requires authenticated session + CSRF token).
- **Backup location:** `<repo_root>/backups/amplify_backup_YYYYMMDD_HHMMSS_ffffff.db` (excluded from Git).

## Safe Restore & Verification Steps

Never overwrite the active `amplify.db` before verifying the backup in a separate file.

1. **Stop the running backend server** (`uvicorn`).
2. **Verify the backup in a temporary database:**
   ```bash
   cp backups/amplify_backup_<timestamp>.db /tmp/amplify_restore_test.db
   sqlite3 /tmp/amplify_restore_test.db "PRAGMA integrity_check;"
   sqlite3 /tmp/amplify_restore_test.db "PRAGMA foreign_key_check;"
   sqlite3 /tmp/amplify_restore_test.db "SELECT COUNT(*) FROM contacts;"
   ```
   Confirm `integrity_check` returns `ok` and `foreign_key_check` returns no rows.
3. **Preserve the current database before replacing:**
   ```bash
   mv amplify.db amplify.db.pre_restore.$(date +%Y%m%d_%H%M%S)
   ```
4. **Promote the verified backup:**
   ```bash
   cp /tmp/amplify_restore_test.db amplify.db
   rm /tmp/amplify_restore_test.db
   ```
5. **Run migrations (if restoring an older schema) and start the server:**
   ```bash
   cd backend && .venv/bin/alembic upgrade head
   .venv/bin/uvicorn app.main:app --reload --port 8000
   ```

