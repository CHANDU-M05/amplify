import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import HTTPException, status

from app.core.config import ROOT_DIR

DEFAULT_BACKUP_DIR = ROOT_DIR / "backups"
EXPECTED_TABLES = {
    "contacts",
    "interactions",
    "follow_ups",
    "tasks",
    "ai_records",
    "application_settings",
}


def resolve_sqlite_path(database_url: str) -> Path:
    """Extract a local SQLite file path from a SQLAlchemy database URL."""
    if not database_url.startswith("sqlite:///"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Online SQLite backup is only supported for file-based SQLite databases.",
        )
    raw_path = database_url[len("sqlite:///") :]
    if raw_path == ":memory:" or not raw_path:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot back up an in-memory SQLite database.",
        )
    return Path(raw_path).resolve()


def create_sqlite_backup(database_url: str, backup_dir: Path = DEFAULT_BACKUP_DIR) -> dict[str, Any]:
    """Create a transactionally consistent snapshot using SQLite's online backup API."""
    src_path = resolve_sqlite_path(database_url)
    if not src_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active SQLite database file does not exist yet.",
        )

    backup_dir.mkdir(parents=True, exist_ok=True)
    now_utc = datetime.now(timezone.utc)
    filename = f"amplify_backup_{now_utc.strftime('%Y%m%d_%H%M%S_%f')}.db"
    dst_path = backup_dir / filename

    src_conn: sqlite3.Connection | None = None
    dst_conn: sqlite3.Connection | None = None
    try:
        src_conn = sqlite3.connect(f"file:{src_path}?mode=ro", uri=True)
        dst_conn = sqlite3.connect(str(dst_path))
        src_conn.backup(dst_conn)
    except sqlite3.Error as exc:
        if dst_path.exists():
            dst_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create SQLite backup.",
        ) from exc
    finally:
        if dst_conn is not None:
            dst_conn.close()
        if src_conn is not None:
            src_conn.close()

    return {
        "filename": filename,
        "size_bytes": dst_path.stat().st_size,
        "created_at": now_utc.isoformat(),
    }


def list_sqlite_backups(backup_dir: Path = DEFAULT_BACKUP_DIR) -> list[dict[str, Any]]:
    """List available SQLite backups newest-first."""
    if not backup_dir.exists():
        return []
    files = sorted(backup_dir.glob("amplify_backup_*.db"), key=lambda p: p.stat().st_mtime, reverse=True)
    return [
        {
            "filename": f.name,
            "size_bytes": f.stat().st_size,
            "created_at": datetime.fromtimestamp(f.stat().st_mtime, tz=timezone.utc).isoformat(),
        }
        for f in files
    ]


def verify_sqlite_backup(backup_path: Path, restore_target: Path) -> dict[str, Any]:
    """
    Restore a backup into a separate target database and validate integrity,
    schema, foreign keys, and record counts without touching the active database.
    """
    if not backup_path.exists():
        raise FileNotFoundError(f"Backup file not found: {backup_path}")
    if backup_path.resolve() == restore_target.resolve():
        raise ValueError("Restore target must be separate from backup source")

    restore_target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(backup_path, restore_target)

    conn = sqlite3.connect(str(restore_target))
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"SQLite integrity_check failed: {integrity}")

        fk_violations = conn.execute("PRAGMA foreign_key_check").fetchall()
        if fk_violations:
            raise RuntimeError(f"Foreign key violations detected: {fk_violations}")

        tables = {
            row[0]
            for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        missing = EXPECTED_TABLES - tables
        if missing:
            raise RuntimeError(f"Restored database missing expected tables: {sorted(missing)}")

        counts = {
            table: conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in sorted(EXPECTED_TABLES)
        }
        return {
            "integrity": integrity,
            "foreign_key_violations": 0,
            "tables": sorted(tables),
            "counts": counts,
        }
    finally:
        conn.close()

