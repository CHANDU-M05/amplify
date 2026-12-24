from datetime import date, datetime
from typing import Optional
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.routes.follow_ups import to_follow_up_response
from app.api.routes.tasks import to_task_response
from app.core.security import require_auth
from app.core.time_utils import get_configured_timezone, local_today
from app.db.session import get_db
from app.models.contact import Contact
from app.models.follow_up import FollowUp
from app.models.interaction import Interaction
from app.models.task import Task
from app.schemas.follow_up import FollowUpResponse
from app.schemas.task import TaskResponse

router = APIRouter(prefix="/dashboard", tags=["dashboard"], dependencies=[Depends(require_auth)])


class RecentContactSummary(BaseModel):
    id: uuid.UUID
    name: str
    business_name: Optional[str] = None
    status: str
    last_interaction_at: datetime


class DashboardCounts(BaseModel):
    overdue_follow_ups: int
    today_follow_ups: int
    upcoming_follow_ups: int
    overdue_tasks: int
    today_tasks: int
    pending_tasks_total: int


class TodayDashboardResponse(BaseModel):
    timezone: str
    today_date: date
    overdue_follow_ups: list[FollowUpResponse]
    today_follow_ups: list[FollowUpResponse]
    upcoming_follow_ups: list[FollowUpResponse]
    overdue_tasks: list[TaskResponse]
    today_tasks: list[TaskResponse]
    other_pending_tasks: list[TaskResponse]
    recent_contacts: list[RecentContactSummary]
    counts: DashboardCounts


@router.get("/today", response_model=TodayDashboardResponse)
def get_today_dashboard(db: Session = Depends(get_db)) -> TodayDashboardResponse:
    tz = get_configured_timezone(db)
    today_local = local_today(tz)

    pending_follow_ups = (
        db.execute(
            select(FollowUp)
            .options(joinedload(FollowUp.contact))
            .where(FollowUp.status == "Pending")
            .order_by(FollowUp.due_date.asc(), FollowUp.due_at.asc(), FollowUp.created_at.asc())
        )
        .scalars()
        .all()
    )
    active_follow_ups = [to_follow_up_response(f, today_local) for f in pending_follow_ups if not f.contact.is_archived]

    overdue_fu = [f for f in active_follow_ups if f.due_bucket == "overdue"]
    today_fu = [f for f in active_follow_ups if f.due_bucket == "today"]
    upcoming_fu = [f for f in active_follow_ups if f.due_bucket == "upcoming"]

    pending_tasks_rows = (
        db.execute(
            select(Task)
            .options(joinedload(Task.contact))
            .where(Task.status == "Pending")
            .order_by(Task.due_date.asc().nullslast(), Task.created_at.asc())
        )
        .scalars()
        .all()
    )
    pending_tasks = [
        to_task_response(t, today_local)
        for t in pending_tasks_rows
        if t.contact is None or not t.contact.is_archived
    ]

    overdue_tasks = [t for t in pending_tasks if t.due_bucket == "overdue"]
    today_tasks = [t for t in pending_tasks if t.due_bucket == "today"]
    other_tasks = [t for t in pending_tasks if t.due_bucket in ("upcoming", "none")]

    recent_rows = db.execute(
        select(
            Contact.id,
            Contact.name,
            Contact.business_name,
            Contact.status,
            func.max(Interaction.occurred_at).label("last_at"),
        )
        .join(Interaction, Interaction.contact_id == Contact.id)
        .where(Contact.is_archived.is_(False))
        .group_by(Contact.id)
        .order_by(func.max(Interaction.occurred_at).desc())
        .limit(5)
    ).all()

    recent_contacts = [
        RecentContactSummary(
            id=r[0],
            name=r[1],
            business_name=r[2],
            status=r[3],
            last_interaction_at=r[4],
        )
        for r in recent_rows
    ]

    return TodayDashboardResponse(
        timezone=str(tz),
        today_date=today_local,
        overdue_follow_ups=overdue_fu,
        today_follow_ups=today_fu,
        upcoming_follow_ups=upcoming_fu,
        overdue_tasks=overdue_tasks,
        today_tasks=today_tasks,
        other_pending_tasks=other_tasks,
        recent_contacts=recent_contacts,
        counts=DashboardCounts(
            overdue_follow_ups=len(overdue_fu),
            today_follow_ups=len(today_fu),
            upcoming_follow_ups=len(upcoming_fu),
            overdue_tasks=len(overdue_tasks),
            today_tasks=len(today_tasks),
            pending_tasks_total=len(pending_tasks),
        ),
    )

