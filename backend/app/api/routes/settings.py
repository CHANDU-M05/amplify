from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import require_auth
from app.db.session import get_db
from app.models.settings import ApplicationSettings, DEFAULT_SERVICE_CATALOG

router = APIRouter(prefix="/settings", tags=["settings"], dependencies=[Depends(require_auth)])


class ServiceCatalogItem(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    description: str = Field(default="", max_length=500)


class SettingsResponse(BaseModel):
    timezone: str
    service_catalog: list[ServiceCatalogItem]
    preferences: dict[str, Any]


class SettingsUpdateRequest(BaseModel):
    timezone: str = Field(default="Asia/Kolkata", min_length=1, max_length=64)
    service_catalog: list[ServiceCatalogItem] = Field(default_factory=list)
    preferences: dict[str, Any] = Field(default_factory=dict)


def get_or_create_settings(db: Session) -> ApplicationSettings:
    """Fetch singleton application settings, creating defaults if absent."""
    row = db.execute(select(ApplicationSettings).limit(1)).scalar_one_or_none()
    if row is None:
        row = ApplicationSettings(
            timezone="Asia/Kolkata",
            service_catalog=list(DEFAULT_SERVICE_CATALOG),
            preferences={},
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


@router.get("", response_model=SettingsResponse)
def read_settings(db: Session = Depends(get_db)) -> SettingsResponse:
    row = get_or_create_settings(db)
    return SettingsResponse(
        timezone=row.timezone,
        service_catalog=[ServiceCatalogItem(**item) for item in (row.service_catalog or [])],
        preferences=row.preferences or {},
    )


@router.put("", response_model=SettingsResponse)
def update_settings(payload: SettingsUpdateRequest, db: Session = Depends(get_db)) -> SettingsResponse:
    try:
        ZoneInfo(payload.timezone)
    except ZoneInfoNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid IANA timezone: {payload.timezone}",
        ) from exc

    row = get_or_create_settings(db)
    row.timezone = payload.timezone
    row.service_catalog = [item.model_dump() for item in payload.service_catalog]
    row.preferences = payload.preferences
    db.commit()
    db.refresh(row)

    return SettingsResponse(
        timezone=row.timezone,
        service_catalog=[ServiceCatalogItem(**item) for item in (row.service_catalog or [])],
        preferences=row.preferences or {},
    )

