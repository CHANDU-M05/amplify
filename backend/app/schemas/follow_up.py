import uuid
from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.core.normalization import FOLLOW_UP_CATEGORIES, PRIORITIES


class FollowUpCreate(BaseModel):
    contact_id: uuid.UUID
    title: str = Field(min_length=1, max_length=255)
    category: str = Field(default="Initial contact", max_length=64)
    reason: Optional[str] = None
    due_date: Optional[date] = None
    due_at: Optional[datetime] = None
    priority: str = Field(default="Medium", max_length=32)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Follow-up title cannot be blank")
        return cleaned

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        if value not in FOLLOW_UP_CATEGORIES:
            raise ValueError(f"Invalid category '{value}'")
        return value

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: str) -> str:
        if value not in PRIORITIES:
            raise ValueError(f"Invalid priority '{value}'")
        return value


class FollowUpUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    category: Optional[str] = Field(default=None, max_length=64)
    reason: Optional[str] = None
    due_date: Optional[date] = None
    due_at: Optional[datetime] = None
    priority: Optional[str] = Field(default=None, max_length=32)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Follow-up title cannot be blank")
        return cleaned

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in FOLLOW_UP_CATEGORIES:
            raise ValueError(f"Invalid category '{value}'")
        return value

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in PRIORITIES:
            raise ValueError(f"Invalid priority '{value}'")
        return value


class FollowUpCompleteRequest(BaseModel):
    outcome: Optional[str] = None
    next_action: Optional[str] = None
    activity_type: str = Field(default="Follow-up", max_length=64)


class FollowUpResponse(BaseModel):
    id: uuid.UUID
    contact_id: uuid.UUID
    contact_name: str
    contact_business_name: Optional[str] = None
    contact_is_archived: bool
    title: str
    category: str
    reason: Optional[str] = None
    due_date: date
    due_at: Optional[datetime] = None
    priority: str
    status: str
    outcome: Optional[str] = None
    completed_at: Optional[datetime] = None
    completed_interaction_id: Optional[uuid.UUID] = None
    due_bucket: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class FollowUpListResponse(BaseModel):
    items: list[FollowUpResponse]
    total: int

