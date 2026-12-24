import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, JSON, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, utc_now


DEFAULT_SERVICE_CATALOG = [
    {"name": "Website Development", "description": "Custom responsive business websites and web applications"},
    {"name": "SEO & Local Search", "description": "Search engine optimization and Google Business Profile growth"},
    {"name": "Performance Marketing", "description": "Paid search and social media lead generation campaigns"},
    {"name": "Social Media Management", "description": "Content strategy, design, and ongoing channel management"},
    {"name": "Branding & Creative", "description": "Visual identity, brand guidelines, and marketing collateral"},
]


class ApplicationSettings(Base):
    """Singleton application preferences, timezone, and service catalog."""

    __tablename__ = "application_settings"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    timezone: Mapped[str] = mapped_column(String(64), nullable=False, default="Asia/Kolkata")
    service_catalog: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=lambda: list(DEFAULT_SERVICE_CATALOG)
    )
    preferences: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

