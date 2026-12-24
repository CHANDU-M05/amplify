from datetime import date, datetime, timezone
from typing import Literal, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.settings import ApplicationSettings

DueBucket = Literal["overdue", "today", "upcoming", "none"]


def get_configured_timezone(db: Session) -> ZoneInfo:
    """Return the configured IANA timezone from application_settings, defaulting to Asia/Kolkata."""
    row = db.execute(select(ApplicationSettings).limit(1)).scalar_one_or_none()
    tz_name = row.timezone if row and row.timezone else "Asia/Kolkata"
    try:
        return ZoneInfo(tz_name)
    except ZoneInfoNotFoundError:
        return ZoneInfo("Asia/Kolkata")


def local_today(tz: ZoneInfo, now_utc: Optional[datetime] = None) -> date:
    """Return today's calendar date in the user's configured timezone."""
    ref = now_utc or datetime.now(timezone.utc)
    if ref.tzinfo is None:
        ref = ref.replace(tzinfo=timezone.utc)
    return ref.astimezone(tz).date()


def to_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """Normalize a datetime to UTC."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def classify_due_date(due_date: Optional[date], today_local: date) -> DueBucket:
    """Classify a date-only deadline relative to local_today."""
    if due_date is None:
        return "none"
    if due_date < today_local:
        return "overdue"
    if due_date == today_local:
        return "today"
    return "upcoming"

