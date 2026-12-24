import uuid
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.security import require_auth
from app.core.time_utils import classify_due_date, get_configured_timezone, local_today, to_utc
from app.db.session import get_db
from app.models.contact import Contact
from app.models.follow_up import FollowUp
from app.schemas.follow_up import (
    FollowUpCompleteRequest,
    FollowUpCreate,
    FollowUpListResponse,
    FollowUpResponse,
    FollowUpUpdate,
)
from app.services.follow_up_service import complete_follow_up_atomically

router = APIRouter(prefix="/follow-ups", tags=["follow-ups"], dependencies=[Depends(require_auth)])


def to_follow_up_response(item: FollowUp, today_local: date) -> FollowUpResponse:
    bucket = classify_due_date(item.due_date, today_local) if item.status == "Pending" else None
    return FollowUpResponse(
        id=item.id,
        contact_id=item.contact_id,
        contact_name=item.contact.name,
        contact_business_name=item.contact.business_name,
        contact_is_archived=item.contact.is_archived,
        title=item.title,
        category=item.category,
        reason=item.reason,
        due_date=item.due_date,
        due_at=item.due_at,
        priority=item.priority,
        status=item.status,
        outcome=item.outcome,
        completed_at=item.completed_at,
        completed_interaction_id=item.completed_interaction_id,
        due_bucket=bucket,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


@router.get("", response_model=FollowUpListResponse)
def list_follow_ups(
    contact_id: Optional[uuid.UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    bucket: Optional[str] = Query(default=None, pattern="^(overdue|today|upcoming)$"),
    include_archived: Optional[bool] = Query(default=None),
    db: Session = Depends(get_db),
) -> FollowUpListResponse:
    tz = get_configured_timezone(db)
    today_local = local_today(tz)

    stmt = select(FollowUp).options(joinedload(FollowUp.contact))
    if contact_id is not None:
        stmt = stmt.where(FollowUp.contact_id == contact_id)
    if status_filter:
        stmt = stmt.where(FollowUp.status == status_filter)

    # Default: hide archived contacts from global queue, but show them when inspecting a specific contact
    show_archived = include_archived if include_archived is not None else (contact_id is not None)

    rows = (
        db.execute(stmt.order_by(FollowUp.due_date.asc(), FollowUp.due_at.asc(), FollowUp.created_at.desc()))
        .scalars()
        .all()
    )

    if not show_archived:
        rows = [r for r in rows if not r.contact.is_archived]

    responses = [to_follow_up_response(r, today_local) for r in rows]
    if bucket:
        responses = [r for r in responses if r.due_bucket == bucket]

    return FollowUpListResponse(items=responses, total=len(responses))


@router.post("", response_model=FollowUpResponse, status_code=status.HTTP_201_CREATED)
def create_follow_up(payload: FollowUpCreate, db: Session = Depends(get_db)) -> FollowUpResponse:
    contact = db.get(Contact, payload.contact_id)
    if contact is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    tz = get_configured_timezone(db)
    today_local = local_today(tz)
    due_at_utc = to_utc(payload.due_at)

    if payload.due_date is not None:
        due_date_val = payload.due_date
    elif due_at_utc is not None:
        due_date_val = due_at_utc.astimezone(tz).date()
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Either due_date or due_at must be provided",
        )

    item = FollowUp(
        contact_id=contact.id,
        title=payload.title,
        category=payload.category,
        reason=payload.reason.strip() if payload.reason else None,
        due_date=due_date_val,
        due_at=due_at_utc,
        priority=payload.priority,
        status="Pending",
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    item.contact = contact
    return to_follow_up_response(item, today_local)


@router.patch("/{follow_up_id}", response_model=FollowUpResponse)
def update_follow_up(
    follow_up_id: uuid.UUID, payload: FollowUpUpdate, db: Session = Depends(get_db)
) -> FollowUpResponse:
    item = db.execute(
        select(FollowUp).options(joinedload(FollowUp.contact)).where(FollowUp.id == follow_up_id)
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Follow-up not found")

    tz = get_configured_timezone(db)
    today_local = local_today(tz)
    data = payload.model_dump(exclude_unset=True)

    if "title" in data and data["title"] is not None:
        item.title = data["title"]
    if "category" in data and data["category"] is not None:
        item.category = data["category"]
    if "reason" in data:
        item.reason = data["reason"].strip() if data["reason"] else None
    if "priority" in data and data["priority"] is not None:
        item.priority = data["priority"]
    if "due_at" in data:
        item.due_at = to_utc(data["due_at"])
        if "due_date" not in data and item.due_at is not None:
            item.due_date = item.due_at.astimezone(tz).date()
    if "due_date" in data and data["due_date"] is not None:
        item.due_date = data["due_date"]

    db.commit()
    db.refresh(item)
    return to_follow_up_response(item, today_local)


@router.post("/{follow_up_id}/complete", response_model=FollowUpResponse)
def complete_follow_up(
    follow_up_id: uuid.UUID, payload: FollowUpCompleteRequest, db: Session = Depends(get_db)
) -> FollowUpResponse:
    tz = get_configured_timezone(db)
    today_local = local_today(tz)
    item = complete_follow_up_atomically(
        db,
        follow_up_id=follow_up_id,
        outcome=payload.outcome,
        next_action=payload.next_action,
        activity_type=payload.activity_type,
    )
    return to_follow_up_response(item, today_local)


@router.post("/{follow_up_id}/cancel", response_model=FollowUpResponse)
def cancel_follow_up(follow_up_id: uuid.UUID, db: Session = Depends(get_db)) -> FollowUpResponse:
    item = db.execute(
        select(FollowUp).options(joinedload(FollowUp.contact)).where(FollowUp.id == follow_up_id)
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Follow-up not found")

    if item.status == "Completed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot cancel an already completed follow-up",
        )

    item.status = "Cancelled"
    db.commit()
    db.refresh(item)

    tz = get_configured_timezone(db)
    return to_follow_up_response(item, local_today(tz))

