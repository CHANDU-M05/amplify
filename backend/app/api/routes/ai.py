import uuid
from datetime import datetime
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import require_auth
from app.db.session import get_db
from app.models.ai_record import AIRecord
from app.models.contact import Contact
from app.models.task import Task
from app.schemas.ai import SuggestedTaskItem
from app.schemas.task import TaskResponse
from app.api.routes.tasks import to_task_response
from app.core.time_utils import get_configured_timezone, local_today
from app.services.ai_provider import GeminiProvider, get_ai_provider
from app.services.ai_service import (
    extract_requirements,
    extract_tasks,
    generate_communication_draft,
    recommend_follow_up,
    summarize_conversation,
)

router = APIRouter(prefix="/ai", tags=["ai"], dependencies=[Depends(require_auth)])


class NotesRequest(BaseModel):
    notes: str = Field(min_length=1)
    contact_id: Optional[uuid.UUID] = None


class DraftRequest(BaseModel):
    notes: str = Field(min_length=1)
    contact_id: Optional[uuid.UUID] = None
    channel: Literal["email", "whatsapp"] = "email"
    draft_type: str = Field(default="Follow-up message", min_length=1, max_length=100)


class RecommendRequest(BaseModel):
    contact_id: uuid.UUID
    notes: str = ""


class AIRecordUpdate(BaseModel):
    generated_content: Optional[str] = None
    structured_metadata: Optional[dict[str, Any]] = None
    approval_status: Optional[Literal["pending", "approved", "edited", "rejected"]] = None


class ApproveTasksRequest(BaseModel):
    tasks: list[SuggestedTaskItem] = Field(min_length=1)
    contact_id: Optional[uuid.UUID] = None


class SaveToContactRequest(BaseModel):
    contact_id: uuid.UUID
    content: Optional[str] = None


class AIRecordResponse(BaseModel):
    id: uuid.UUID
    contact_id: Optional[uuid.UUID] = None
    record_type: str
    input_notes: str
    generated_content: Optional[str] = None
    structured_metadata: dict[str, Any]
    approval_status: str
    created_at: datetime
    updated_at: datetime


def _to_ai_response(row: AIRecord) -> AIRecordResponse:
    return AIRecordResponse(
        id=row.id,
        contact_id=row.contact_id,
        record_type=row.record_type,
        input_notes=row.input_notes,
        generated_content=row.generated_content,
        structured_metadata=row.structured_metadata or {},
        approval_status=row.approval_status,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.post("/extract-requirements", response_model=AIRecordResponse)
def api_extract_requirements(
    payload: NotesRequest,
    db: Session = Depends(get_db),
    provider: GeminiProvider = Depends(get_ai_provider),
) -> AIRecordResponse:
    row = extract_requirements(db, provider=provider, notes=payload.notes, contact_id=payload.contact_id)
    return _to_ai_response(row)


@router.post("/summarize", response_model=AIRecordResponse)
def api_summarize(
    payload: NotesRequest,
    db: Session = Depends(get_db),
    provider: GeminiProvider = Depends(get_ai_provider),
) -> AIRecordResponse:
    row = summarize_conversation(db, provider=provider, notes=payload.notes, contact_id=payload.contact_id)
    return _to_ai_response(row)


@router.post("/draft", response_model=AIRecordResponse)
def api_draft(
    payload: DraftRequest,
    db: Session = Depends(get_db),
    provider: GeminiProvider = Depends(get_ai_provider),
) -> AIRecordResponse:
    row = generate_communication_draft(
        db,
        provider=provider,
        notes=payload.notes,
        contact_id=payload.contact_id,
        channel=payload.channel,
        draft_type=payload.draft_type,
    )
    return _to_ai_response(row)


@router.post("/recommend", response_model=AIRecordResponse)
def api_recommend(
    payload: RecommendRequest,
    db: Session = Depends(get_db),
    provider: GeminiProvider = Depends(get_ai_provider),
) -> AIRecordResponse:
    row = recommend_follow_up(db, provider=provider, contact_id=payload.contact_id, notes=payload.notes)
    return _to_ai_response(row)


@router.post("/extract-tasks", response_model=AIRecordResponse)
def api_extract_tasks(
    payload: NotesRequest,
    db: Session = Depends(get_db),
    provider: GeminiProvider = Depends(get_ai_provider),
) -> AIRecordResponse:
    row = extract_tasks(db, provider=provider, notes=payload.notes, contact_id=payload.contact_id)
    return _to_ai_response(row)


@router.get("/records", response_model=list[AIRecordResponse])
def list_ai_records(
    contact_id: Optional[uuid.UUID] = Query(default=None),
    record_type: Optional[str] = Query(default=None),
    approval_status: Optional[str] = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[AIRecordResponse]:
    stmt = select(AIRecord)
    if contact_id is not None:
        stmt = stmt.where(AIRecord.contact_id == contact_id)
    if record_type:
        stmt = stmt.where(AIRecord.record_type == record_type)
    if approval_status:
        stmt = stmt.where(AIRecord.approval_status == approval_status)
    rows = db.execute(stmt.order_by(AIRecord.created_at.desc()).limit(limit)).scalars().all()
    return [_to_ai_response(r) for r in rows]


@router.patch("/records/{record_id}", response_model=AIRecordResponse)
def update_ai_record(
    record_id: uuid.UUID, payload: AIRecordUpdate, db: Session = Depends(get_db)
) -> AIRecordResponse:
    row = db.get(AIRecord, record_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AI record not found")

    data = payload.model_dump(exclude_unset=True)
    if "generated_content" in data:
        row.generated_content = data["generated_content"]
    if "structured_metadata" in data and data["structured_metadata"] is not None:
        row.structured_metadata = data["structured_metadata"]
    if "approval_status" in data and data["approval_status"] is not None:
        row.approval_status = data["approval_status"]

    db.commit()
    db.refresh(row)
    return _to_ai_response(row)


@router.post("/records/{record_id}/approve-tasks", response_model=list[TaskResponse])
def approve_extracted_tasks(
    record_id: uuid.UUID, payload: ApproveTasksRequest, db: Session = Depends(get_db)
) -> list[TaskResponse]:
    row = db.get(AIRecord, record_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AI record not found")

    tz = get_configured_timezone(db)
    today_local = local_today(tz)

    # Idempotency guard: if tasks were already approved for this record, return them without duplicating
    existing_ids = (row.structured_metadata or {}).get("approved_task_ids")
    if row.approval_status == "approved" and isinstance(existing_ids, list) and existing_ids:
        existing_tasks = []
        for tid_str in existing_ids:
            try:
                task_obj = db.get(Task, uuid.UUID(str(tid_str)))
                if task_obj is not None:
                    existing_tasks.append(task_obj)
            except ValueError:
                continue
        return [to_task_response(t, today_local) for t in existing_tasks]

    target_contact_id = payload.contact_id or row.contact_id
    contact = None
    if target_contact_id is not None:
        contact = db.get(Contact, target_contact_id)
        if contact is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    created_tasks: list[Task] = []
    for t in payload.tasks:
        task = Task(
            contact_id=target_contact_id,
            title=t.title.strip(),
            description=t.description.strip() if t.description else None,
            priority=t.priority,
            status="Pending",
        )
        db.add(task)
        created_tasks.append(task)

    db.flush()
    meta = dict(row.structured_metadata or {})
    meta["approved_task_ids"] = [str(t.id) for t in created_tasks]
    row.structured_metadata = meta
    row.approval_status = "approved"
    db.commit()

    for task in created_tasks:
        db.refresh(task)
        task.contact = contact
    return [to_task_response(t, today_local) for t in created_tasks]


@router.post("/records/{record_id}/save-to-contact", response_model=AIRecordResponse)
def save_ai_record_to_contact(
    record_id: uuid.UUID, payload: SaveToContactRequest, db: Session = Depends(get_db)
) -> AIRecordResponse:
    row = db.get(AIRecord, record_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AI record not found")

    contact = db.get(Contact, payload.contact_id)
    if contact is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    text_to_save = (payload.content if payload.content is not None else row.generated_content) or ""
    if text_to_save.strip():
        existing = (contact.notes or "").strip()
        contact.notes = f"{existing}\n\n---\n{text_to_save.strip()}" if existing else text_to_save.strip()

    row.contact_id = contact.id
    row.approval_status = "approved"
    db.commit()
    db.refresh(row)
    return _to_ai_response(row)

