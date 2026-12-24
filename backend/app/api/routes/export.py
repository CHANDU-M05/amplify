import csv
import io
import json
from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.routes.settings import get_or_create_settings
from app.core.security import require_auth
from app.db.session import get_db
from app.models.ai_record import AIRecord
from app.models.contact import Contact
from app.models.follow_up import FollowUp
from app.models.interaction import Interaction
from app.models.task import Task

router = APIRouter(prefix="/export", tags=["export"], dependencies=[Depends(require_auth)])


def _iso_utc(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc).isoformat()
    return dt.astimezone(timezone.utc).isoformat()


def _build_export_payload(db: Session) -> dict[str, Any]:
    settings = get_or_create_settings(db)
    contacts = db.execute(select(Contact).order_by(Contact.created_at.asc())).scalars().all()
    interactions = db.execute(select(Interaction).order_by(Interaction.occurred_at.asc())).scalars().all()
    follow_ups = db.execute(select(FollowUp).order_by(FollowUp.due_date.asc(), FollowUp.created_at.asc())).scalars().all()
    tasks = db.execute(select(Task).order_by(Task.created_at.asc())).scalars().all()
    ai_records = db.execute(select(AIRecord).order_by(AIRecord.created_at.asc())).scalars().all()

    return {
        "app": "AMPLIFY",
        "version": "1.0",
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "settings": {
            "timezone": settings.timezone,
            "service_catalog": settings.service_catalog or [],
            "preferences": settings.preferences or {},
            "updated_at": _iso_utc(settings.updated_at),
        },
        "contacts": [
            {
                "id": str(c.id),
                "name": c.name,
                "email": c.email,
                "phone": c.phone,
                "phone_normalized": c.phone_normalized,
                "business_name": c.business_name,
                "business_category": c.business_category,
                "enquiry_source": c.enquiry_source,
                "service_interest": c.service_interest or [],
                "status": c.status,
                "notes": c.notes,
                "is_archived": c.is_archived,
                "created_at": _iso_utc(c.created_at),
                "updated_at": _iso_utc(c.updated_at),
            }
            for c in contacts
        ],
        "interactions": [
            {
                "id": str(i.id),
                "contact_id": str(i.contact_id),
                "activity_type": i.activity_type,
                "summary": i.summary,
                "outcome": i.outcome,
                "next_action": i.next_action,
                "occurred_at": _iso_utc(i.occurred_at),
                "created_at": _iso_utc(i.created_at),
            }
            for i in interactions
        ],
        "follow_ups": [
            {
                "id": str(f.id),
                "contact_id": str(f.contact_id),
                "title": f.title,
                "category": f.category,
                "reason": f.reason,
                "due_date": f.due_date.isoformat(),
                "due_at": _iso_utc(f.due_at),
                "priority": f.priority,
                "status": f.status,
                "outcome": f.outcome,
                "completed_at": _iso_utc(f.completed_at),
                "completed_interaction_id": str(f.completed_interaction_id) if f.completed_interaction_id else None,
                "created_at": _iso_utc(f.created_at),
                "updated_at": _iso_utc(f.updated_at),
            }
            for f in follow_ups
        ],
        "tasks": [
            {
                "id": str(t.id),
                "contact_id": str(t.contact_id) if t.contact_id else None,
                "title": t.title,
                "description": t.description,
                "due_date": t.due_date.isoformat() if t.due_date else None,
                "due_at": _iso_utc(t.due_at),
                "priority": t.priority,
                "status": t.status,
                "completed_at": _iso_utc(t.completed_at),
                "created_at": _iso_utc(t.created_at),
                "updated_at": _iso_utc(t.updated_at),
            }
            for t in tasks
        ],
        "ai_records": [
            {
                "id": str(a.id),
                "contact_id": str(a.contact_id) if a.contact_id else None,
                "record_type": a.record_type,
                "input_notes": a.input_notes,
                "generated_content": a.generated_content,
                "structured_metadata": a.structured_metadata or {},
                "approval_status": a.approval_status,
                "created_at": _iso_utc(a.created_at),
                "updated_at": _iso_utc(a.updated_at),
            }
            for a in ai_records
        ],
    }


@router.get("")
@router.get("/json")
def export_json(db: Session = Depends(get_db)) -> Response:
    """Export all AMPLIFY records as JSON without exposing secrets or auth material."""
    payload = _build_export_payload(db)
    date_tag = datetime.now(timezone.utc).strftime("%Y%m%d")
    return Response(
        content=json.dumps(payload, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="amplify_export_{date_tag}.json"'},
    )


@router.get("/csv/{entity}")
def export_csv(
    entity: Literal["contacts", "interactions", "follow_ups", "tasks"],
    db: Session = Depends(get_db),
) -> Response:
    """Export a single entity table as UTF-8 CSV preserving UUIDs, UTC timestamps, and date-only fields."""
    payload = _build_export_payload(db)
    rows: list[dict[str, Any]] = payload[entity]

    field_map = {
        "contacts": [
            "id", "name", "email", "phone", "phone_normalized", "business_name",
            "business_category", "enquiry_source", "service_interest", "status",
            "notes", "is_archived", "created_at", "updated_at",
        ],
        "interactions": [
            "id", "contact_id", "activity_type", "summary", "outcome",
            "next_action", "occurred_at", "created_at",
        ],
        "follow_ups": [
            "id", "contact_id", "title", "category", "reason", "due_date",
            "due_at", "priority", "status", "outcome", "completed_at",
            "completed_interaction_id", "created_at", "updated_at",
        ],
        "tasks": [
            "id", "contact_id", "title", "description", "due_date", "due_at",
            "priority", "status", "completed_at", "created_at", "updated_at",
        ],
    }

    buf = io.StringIO()
    headers = field_map[entity]
    writer = csv.DictWriter(buf, fieldnames=headers)
    writer.writeheader()
    for row in rows:
        flat = dict(row)
        if "service_interest" in flat and isinstance(flat["service_interest"], list):
            flat["service_interest"] = "; ".join(flat["service_interest"])
        writer.writerow({k: flat.get(k, "") for k in headers})

    date_tag = datetime.now(timezone.utc).strftime("%Y%m%d")
    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="amplify_{entity}_{date_tag}.csv"'},
    )

