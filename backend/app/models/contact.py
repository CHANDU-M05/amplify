import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, utc_now


class Contact(Base):
    """Prospect or client record."""

    __tablename__ = "contacts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    phone_normalized: Mapped[Optional[str]] = mapped_column(String(32), nullable=True, index=True)
    business_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    business_category: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    enquiry_source: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    service_interest: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(64), nullable=False, default="New", index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    interactions = relationship("Interaction", back_populates="contact", cascade="all, delete-orphan")
    follow_ups = relationship("FollowUp", back_populates="contact", cascade="all, delete-orphan")
    tasks = relationship("Task", back_populates="contact")
    ai_records = relationship("AIRecord", back_populates="contact")

