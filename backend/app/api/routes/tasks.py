import uuid
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.security import require_auth
from app.core.time_utils import classify_due_date, get_configured_timezone, local_today, to_utc
from app.db.base import utc_now
from app.db.session import get_db
from app.models.contact import Contact
from app.models.task import Task
from app.schemas.task import TaskCreate, TaskListResponse, TaskResponse, TaskUpdate

router = APIRouter(prefix="/tasks", tags=["tasks"], dependencies=[Depends(require_auth)])


def to_task_response(item: Task, today_local: date) -> TaskResponse:
    bucket = classify_due_date(item.due_date, today_local) if item.status == "Pending" else None
    return TaskResponse(
        id=item.id,
        contact_id=item.contact_id,
        contact_name=item.contact.name if item.contact else None,
        title=item.title,
        description=item.description,
        due_date=item.due_date,
        due_at=item.due_at,
        priority=item.priority,
        status=item.status,
        due_bucket=bucket,
        completed_at=item.completed_at,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


@router.get("", response_model=TaskListResponse)
def list_tasks(
    contact_id: Optional[uuid.UUID] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> TaskListResponse:
    tz = get_configured_timezone(db)
    today_local = local_today(tz)

    stmt = select(Task).options(joinedload(Task.contact))
    if contact_id is not None:
        stmt = stmt.where(Task.contact_id == contact_id)
    if status_filter:
        stmt = stmt.where(Task.status == status_filter)

    rows = (
        db.execute(stmt.order_by(Task.due_date.asc().nullslast(), Task.created_at.desc()))
        .scalars()
        .all()
    )
    responses = [to_task_response(r, today_local) for r in rows]
    return TaskListResponse(items=responses, total=len(responses))


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)) -> TaskResponse:
    contact = None
    if payload.contact_id is not None:
        contact = db.get(Contact, payload.contact_id)
        if contact is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")

    tz = get_configured_timezone(db)
    today_local = local_today(tz)
    due_at_utc = to_utc(payload.due_at)
    due_date_val = payload.due_date
    if due_date_val is None and due_at_utc is not None:
        due_date_val = due_at_utc.astimezone(tz).date()

    item = Task(
        contact_id=payload.contact_id,
        title=payload.title,
        description=payload.description.strip() if payload.description else None,
        due_date=due_date_val,
        due_at=due_at_utc,
        priority=payload.priority,
        status="Pending",
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    item.contact = contact
    return to_task_response(item, today_local)


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(task_id: uuid.UUID, payload: TaskUpdate, db: Session = Depends(get_db)) -> TaskResponse:
    item = db.execute(select(Task).options(joinedload(Task.contact)).where(Task.id == task_id)).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    tz = get_configured_timezone(db)
    today_local = local_today(tz)
    data = payload.model_dump(exclude_unset=True)

    if "contact_id" in data:
        if data["contact_id"] is not None and db.get(Contact, data["contact_id"]) is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
        item.contact_id = data["contact_id"]
    if "title" in data and data["title"] is not None:
        item.title = data["title"]
    if "description" in data:
        item.description = data["description"].strip() if data["description"] else None
    if "priority" in data and data["priority"] is not None:
        item.priority = data["priority"]
    if "due_at" in data:
        item.due_at = to_utc(data["due_at"])
        if "due_date" not in data and item.due_at is not None:
            item.due_date = item.due_at.astimezone(tz).date()
    if "due_date" in data:
        item.due_date = data["due_date"]
    if "status" in data and data["status"] is not None:
        item.status = data["status"]
        if item.status == "Completed":
            item.completed_at = item.completed_at or utc_now()
        else:
            item.completed_at = None

    db.commit()
    db.refresh(item)
    return to_task_response(item, today_local)


@router.post("/{task_id}/complete", response_model=TaskResponse)
def complete_task(task_id: uuid.UUID, db: Session = Depends(get_db)) -> TaskResponse:
    item = db.execute(select(Task).options(joinedload(Task.contact)).where(Task.id == task_id)).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    if item.status != "Completed":
        item.status = "Completed"
        item.completed_at = item.completed_at or utc_now()
        db.commit()
        db.refresh(item)

    tz = get_configured_timezone(db)
    return to_task_response(item, local_today(tz))


@router.post("/{task_id}/reopen", response_model=TaskResponse)
def reopen_task(task_id: uuid.UUID, db: Session = Depends(get_db)) -> TaskResponse:
    item = db.execute(select(Task).options(joinedload(Task.contact)).where(Task.id == task_id)).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    item.status = "Pending"
    item.completed_at = None
    db.commit()
    db.refresh(item)

    tz = get_configured_timezone(db)
    return to_task_response(item, local_today(tz))


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: uuid.UUID, db: Session = Depends(get_db)) -> Response:
    item = db.get(Task, task_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

