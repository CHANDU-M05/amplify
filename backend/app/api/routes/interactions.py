import uuid
from datetime import timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.security import require_auth
from app.db.base import utc_now
from app.db.session import get_db
from app.models.contact import Contact
from app.models.interaction import Interaction
from app.schemas.interaction import (
    InteractionCreate,
    InteractionListResponse,
    InteractionResponse,
    InteractionUpdate,
)

router = APIRouter(prefix="/interactions", tags=["interactions"], dependencies=[Depends(require_auth)])


def _to_interaction_response(item: Interaction, contact: Contact) -> InteractionResponse:
    return InteractionResponse(
        id=item.id,
        contact_id=item.contact_id,
        contact_name=contact.name,
        contact_business_name=contact.business_name,
        activity_type=item.activity_type,
        summary=item.summary,
        outcome=item.outcome,
        next_action=item.next_action,
        occurred_at=item.occurred_at,
        created_at=item.created_at,
    )


@router.get("", response_model=InteractionListResponse)
def list_interactions(
    contact_id: Optional[uuid.UUID] = Query(default=None),
    activity_type: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> InteractionListResponse:
    stmt = select(Interaction).options(joinedload(Interaction.contact))

    if contact_id is not None:
        stmt = stmt.where(Interaction.contact_id == contact_id)
    if activity_type:
        stmt = stmt.where(Interaction.activity_type == activity_type)
    if q and q.strip():
        like_term = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Interaction.summary.ilike(like_term),
                Interaction.outcome.ilike(like_term),
                Interaction.next_action.ilike(like_term),
            )
        )

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = db.execute(count_stmt).scalar_one()

    rows = (
        db.execute(
            stmt.order_by(Interaction.occurred_at.desc(), Interaction.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        .scalars()
        .all()
    )

    return InteractionListResponse(
        items=[_to_interaction_response(item, item.contact) for item in rows],
        total=total,
    )


@router.post("", response_model=InteractionResponse, status_code=status.HTTP_201_CREATED)
def create_interaction(payload: InteractionCreate, db: Session = Depends(get_db)) -> InteractionResponse:
    contact = db.get(Contact, payload.contact_id)
    if contact is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    occurred_at = payload.occurred_at
    if occurred_at is None:
        occurred_at = utc_now()
    elif occurred_at.tzinfo is None:
        occurred_at = occurred_at.replace(tzinfo=timezone.utc)
    else:
        occurred_at = occurred_at.astimezone(timezone.utc)

    interaction = Interaction(
        contact_id=contact.id,
        activity_type=payload.activity_type,
        summary=payload.summary,
        outcome=payload.outcome.strip() if payload.outcome else None,
        next_action=payload.next_action.strip() if payload.next_action else None,
        occurred_at=occurred_at,
    )
    db.add(interaction)
    db.commit()
    db.refresh(interaction)

    return _to_interaction_response(interaction, contact)


@router.patch("/{interaction_id}", response_model=InteractionResponse)
def update_interaction(
    interaction_id: uuid.UUID, payload: InteractionUpdate, db: Session = Depends(get_db)
) -> InteractionResponse:
    interaction = db.execute(
        select(Interaction).options(joinedload(Interaction.contact)).where(Interaction.id == interaction_id)
    ).scalar_one_or_none()
    if interaction is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interaction not found")

    data = payload.model_dump(exclude_unset=True)
    if "activity_type" in data and data["activity_type"] is not None:
        interaction.activity_type = data["activity_type"]
    if "summary" in data and data["summary"] is not None:
        interaction.summary = data["summary"]
    if "outcome" in data:
        interaction.outcome = data["outcome"].strip() if data["outcome"] else None
    if "next_action" in data:
        interaction.next_action = data["next_action"].strip() if data["next_action"] else None
    if "occurred_at" in data and data["occurred_at"] is not None:
        ts = data["occurred_at"]
        interaction.occurred_at = ts.replace(tzinfo=timezone.utc) if ts.tzinfo is None else ts.astimezone(timezone.utc)

    db.commit()
    db.refresh(interaction)
    return _to_interaction_response(interaction, interaction.contact)


@router.delete("/{interaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_interaction(interaction_id: uuid.UUID, db: Session = Depends(get_db)) -> Response:
    interaction = db.get(Interaction, interaction_id)
    if interaction is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interaction not found")
    db.delete(interaction)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

