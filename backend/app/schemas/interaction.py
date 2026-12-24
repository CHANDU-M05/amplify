import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.core.normalization import ACTIVITY_TYPES


class InteractionCreate(BaseModel):
    contact_id: uuid.UUID
    activity_type: str = Field(default="Phone call", max_length=64)
    summary: str = Field(min_length=1)
    outcome: Optional[str] = None
    next_action: Optional[str] = None
    occurred_at: Optional[datetime] = None

    @field_validator("activity_type")
    @classmethod
    def validate_activity_type(cls, value: str) -> str:
        if value not in ACTIVITY_TYPES:
            raise ValueError(f"Invalid activity_type '{value}'. Must be one of: {', '.join(ACTIVITY_TYPES)}")
        return value

    @field_validator("summary")
    @classmethod
    def validate_summary(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Summary cannot be blank")
        return cleaned


class InteractionUpdate(BaseModel):
    activity_type: Optional[str] = Field(default=None, max_length=64)
    summary: Optional[str] = Field(default=None, min_length=1)
    outcome: Optional[str] = None
    next_action: Optional[str] = None
    occurred_at: Optional[datetime] = None

    @field_validator("activity_type")
    @classmethod
    def validate_activity_type(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in ACTIVITY_TYPES:
            raise ValueError(f"Invalid activity_type '{value}'. Must be one of: {', '.join(ACTIVITY_TYPES)}")
        return value

    @field_validator("summary")
    @classmethod
    def validate_summary(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Summary cannot be blank")
        return cleaned


class InteractionResponse(BaseModel):
    id: uuid.UUID
    contact_id: uuid.UUID
    contact_name: str
    contact_business_name: Optional[str] = None
    activity_type: str
    summary: str
    outcome: Optional[str] = None
    next_action: Optional[str] = None
    occurred_at: datetime
    created_at: datetime


class InteractionListResponse(BaseModel):
    items: list[InteractionResponse]
    total: int

