import uuid
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.normalization import ACTIVITY_TYPES
from app.db.base import utc_now
from app.models.follow_up import FollowUp
from app.models.interaction import Interaction


def complete_follow_up_atomically(
    db: Session,
    *,
    follow_up_id: uuid.UUID,
    outcome: Optional[str],
    next_action: Optional[str],
    activity_type: str = "Follow-up",
) -> FollowUp:
    """
    Mark a follow-up completed and log an Interaction in one atomic transaction.

    Idempotent: if the follow-up is already Completed with a linked interaction,
    returns it without creating a duplicate interaction.
    """
    if activity_type not in ACTIVITY_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid activity_type '{activity_type}'",
        )

    follow_up = db.execute(
        select(FollowUp).options(joinedload(FollowUp.contact)).where(FollowUp.id == follow_up_id)
    ).scalar_one_or_none()
    if follow_up is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Follow-up not found")

    if follow_up.status == "Completed" and follow_up.completed_interaction_id is not None:
        return follow_up

    if follow_up.status == "Cancelled":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot complete a cancelled follow-up",
        )

    now = utc_now()
    cleaned_outcome = outcome.strip() if outcome else None
    cleaned_next = next_action.strip() if next_action else None

    try:
        interaction = Interaction(
            contact_id=follow_up.contact_id,
            activity_type=activity_type,
            summary=f"Completed follow-up: {follow_up.title}",
            outcome=cleaned_outcome,
            next_action=cleaned_next,
            occurred_at=now,
        )
        db.add(interaction)
        db.flush()

        follow_up.status = "Completed"
        follow_up.outcome = cleaned_outcome
        follow_up.completed_at = now
        follow_up.completed_interaction_id = interaction.id

        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(follow_up)
    return follow_up

