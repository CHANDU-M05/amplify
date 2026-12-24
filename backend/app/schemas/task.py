import uuid
from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.core.normalization import PRIORITIES, TASK_STATUSES


class TaskCreate(BaseModel):
    contact_id: Optional[uuid.UUID] = None
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    due_date: Optional[date] = None
    due_at: Optional[datetime] = None
    priority: str = Field(default="Medium", max_length=32)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Task title cannot be blank")
        return cleaned

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: str) -> str:
        if value not in PRIORITIES:
            raise ValueError(f"Invalid priority '{value}'")
        return value


class TaskUpdate(BaseModel):
    contact_id: Optional[uuid.UUID] = None
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    due_date: Optional[date] = None
    due_at: Optional[datetime] = None
    priority: Optional[str] = Field(default=None, max_length=32)
    status: Optional[str] = Field(default=None, max_length=32)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Task title cannot be blank")
        return cleaned

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in PRIORITIES:
            raise ValueError(f"Invalid priority '{value}'")
        return value

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in TASK_STATUSES:
            raise ValueError(f"Invalid status '{value}'")
        return value


class TaskResponse(BaseModel):
    id: uuid.UUID
    contact_id: Optional[uuid.UUID] = None
    contact_name: Optional[str] = None
    title: str
    description: Optional[str] = None
    due_date: Optional[date] = None
    due_at: Optional[datetime] = None
    priority: str
    status: str
    due_bucket: Optional[str] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class TaskListResponse(BaseModel):
    items: list[TaskResponse]
    total: int

