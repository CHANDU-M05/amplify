from fastapi import APIRouter, Depends

from app.core.config import get_settings
from app.core.security import require_auth
from app.services.backup_service import create_sqlite_backup, list_sqlite_backups

router = APIRouter(prefix="/backup", tags=["backup"], dependencies=[Depends(require_auth)])


@router.get("")
def get_backups() -> dict:
    """List existing SQLite backup snapshots."""
    return {"backups": list_sqlite_backups()}


@router.post("")
def trigger_backup() -> dict:
    """Create an online SQLite backup snapshot."""
    settings = get_settings()
    return create_sqlite_backup(settings.database_url)

