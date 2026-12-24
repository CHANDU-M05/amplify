import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.core.normalization import LEAD_STATUSES


class ContactBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=64)
    business_name: Optional[str] = Field(default=None, max_length=255)
    business_category: Optional[str] = Field(default=None, max_length=128)
    enquiry_source: Optional[str] = Field(default=None, max_length=128)
    service_interest: list[str] = Field(default_factory=list)
    status: str = Field(default="New", max_length=64)
    notes: Optional[str] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Contact name cannot be blank")
        return cleaned

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str) -> str:
        if value not in LEAD_STATUSES:
            raise ValueError(f"Invalid status '{value}'. Must be one of: {', '.join(LEAD_STATUSES)}")
        return value

    @field_validator("service_interest")
    @classmethod
    def clean_service_interest(cls, value: list[str]) -> list[str]:
        seen: set[str] = set()
        cleaned: list[str] = []
        for tag in value:
            item = tag.strip()
            if item and item.lower() not in seen:
                seen.add(item.lower())
                cleaned.append(item)
        return cleaned


class ContactCreate(ContactBase):
    pass


class ContactUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    email: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=64)
    business_name: Optional[str] = Field(default=None, max_length=255)
    business_category: Optional[str] = Field(default=None, max_length=128)
    enquiry_source: Optional[str] = Field(default=None, max_length=128)
    service_interest: Optional[list[str]] = None
    status: Optional[str] = Field(default=None, max_length=64)
    notes: Optional[str] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Contact name cannot be blank")
        return cleaned

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in LEAD_STATUSES:
            raise ValueError(f"Invalid status '{value}'. Must be one of: {', '.join(LEAD_STATUSES)}")
        return value

    @field_validator("service_interest")
    @classmethod
    def clean_service_interest(cls, value: Optional[list[str]]) -> Optional[list[str]]:
        if value is None:
            return None
        seen: set[str] = set()
        cleaned: list[str] = []
        for tag in value:
            item = tag.strip()
            if item and item.lower() not in seen:
                seen.add(item.lower())
                cleaned.append(item)
        return cleaned


class DuplicateMatch(BaseModel):
    id: uuid.UUID
    name: str
    business_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    is_archived: bool
    matched_on: list[str]


class ContactResponse(BaseModel):
    id: uuid.UUID
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    phone_normalized: Optional[str] = None
    business_name: Optional[str] = None
    business_category: Optional[str] = None
    enquiry_source: Optional[str] = None
    service_interest: list[str]
    status: str
    notes: Optional[str] = None
    is_archived: bool
    created_at: datetime
    updated_at: datetime
    last_interaction_at: Optional[datetime] = None
    duplicate_warnings: list[DuplicateMatch] = Field(default_factory=list)


class ContactListResponse(BaseModel):
    items: list[ContactResponse]
    total: int

