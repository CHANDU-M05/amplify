from typing import Literal, Optional

from pydantic import BaseModel, Field


class RequirementExtractionOutput(BaseModel):
    business_type: Optional[str] = None
    client_requirements: list[str] = Field(default_factory=list)
    interested_services: list[str] = Field(default_factory=list)
    budget: Optional[str] = None
    timeline: Optional[str] = None
    missing_information: list[str] = Field(default_factory=list)
    suggested_next_questions: list[str] = Field(default_factory=list)


class ConversationSummaryOutput(BaseModel):
    confirmed_information: list[str] = Field(default_factory=list)
    client_expectations: list[str] = Field(default_factory=list)
    decisions_made: list[str] = Field(default_factory=list)
    pending_questions: list[str] = Field(default_factory=list)
    action_items: list[str] = Field(default_factory=list)
    concise_summary: str = Field(min_length=1)


class CommunicationDraftOutput(BaseModel):
    channel: Literal["email", "whatsapp"] = "email"
    draft_type: str = "Follow-up message"
    subject: Optional[str] = None
    body: str = Field(min_length=1)
    assumptions_or_missing_details: list[str] = Field(default_factory=list)


class FollowUpRecommendationOutput(BaseModel):
    recommended_action: str = Field(min_length=1)
    recommended_category: str = "Initial contact"
    suggested_due_in_days: Optional[int] = Field(default=None, ge=0, le=365)
    rationale: str = Field(min_length=1)
    grounded_in_history: list[str] = Field(default_factory=list)


class SuggestedTaskItem(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    priority: Literal["Low", "Medium", "High"] = "Medium"


class TaskExtractionOutput(BaseModel):
    suggested_tasks: list[SuggestedTaskItem] = Field(default_factory=list)
    notes_summary: str = ""

