import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.normalization import normalize_email, normalize_phone
from app.core.security import require_auth
from app.db.session import get_db
from app.models.contact import Contact
from app.models.interaction import Interaction
from app.schemas.contact import (
    ContactCreate,
    ContactListResponse,
    ContactResponse,
    ContactUpdate,
    DuplicateMatch,
)
from app.services.contact_service import find_duplicate_contacts

router = APIRouter(prefix="/contacts", tags=["contacts"], dependencies=[Depends(require_auth)])


def _to_contact_response(
    contact: Contact,
    *,
    last_interaction_at: Optional[datetime] = None,
    duplicate_warnings: Optional[list[DuplicateMatch]] = None,
) -> ContactResponse:
    return ContactResponse(
        id=contact.id,
        name=contact.name,
        email=contact.email,
        phone=contact.phone,
        phone_normalized=contact.phone_normalized,
        business_name=contact.business_name,
        business_category=contact.business_category,
        enquiry_source=contact.enquiry_source,
        service_interest=list(contact.service_interest or []),
        status=contact.status,
        notes=contact.notes,
        is_archived=contact.is_archived,
        created_at=contact.created_at,
        updated_at=contact.updated_at,
        last_interaction_at=last_interaction_at,
        duplicate_warnings=duplicate_warnings or [],
    )


def _get_last_interaction_map(db: Session, contact_ids: list[uuid.UUID]) -> dict[uuid.UUID, datetime]:
    if not contact_ids:
        return {}
    rows = db.execute(
        select(Interaction.contact_id, func.max(Interaction.occurred_at))
        .where(Interaction.contact_id.in_(contact_ids))
        .group_by(Interaction.contact_id)
    ).all()
    return {row[0]: row[1] for row in rows if row[1] is not None}


def _get_contact_or_404(db: Session, contact_id: uuid.UUID) -> Contact:
    contact = db.get(Contact, contact_id)
    if contact is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    return contact


@router.get("/duplicates", response_model=list[DuplicateMatch])
def check_duplicates(
    phone: Optional[str] = Query(default=None),
    email: Optional[str] = Query(default=None),
    exclude_id: Optional[uuid.UUID] = Query(default=None),
    db: Session = Depends(get_db),
) -> list[DuplicateMatch]:
    """Check for potential duplicate contacts by normalized phone or email."""
    return find_duplicate_contacts(db, phone=phone, email=email, exclude_contact_id=exclude_id)


@router.get("", response_model=ContactListResponse)
def list_contacts(
    q: Optional[str] = Query(default=None, description="Search name, business, email, or phone"),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    service_interest: Optional[str] = Query(default=None),
    archived: str = Query(default="active", pattern="^(active|archived|all)$"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> ContactListResponse:
    stmt = select(Contact)

    if archived == "active":
        stmt = stmt.where(Contact.is_archived.is_(False))
    elif archived == "archived":
        stmt = stmt.where(Contact.is_archived.is_(True))

    if status_filter:
        stmt = stmt.where(Contact.status == status_filter)

    if q and q.strip():
        term = q.strip()
        like_term = f"%{term}%"
        search_clauses = [
            Contact.name.ilike(like_term),
            Contact.business_name.ilike(like_term),
            Contact.email.ilike(like_term),
            Contact.phone.ilike(like_term),
        ]
        digits = normalize_phone(term)
        if digits:
            search_clauses.append(Contact.phone_normalized.ilike(f"%{digits}%"))
        stmt = stmt.where(or_(*search_clauses))

    contacts = db.execute(stmt.order_by(Contact.updated_at.desc(), Contact.name.asc())).scalars().all()

    if service_interest:
        target = service_interest.strip().lower()
        contacts = [c for c in contacts if any(tag.lower() == target for tag in (c.service_interest or []))]

    total = len(contacts)
    page = contacts[offset : offset + limit]
    last_map = _get_last_interaction_map(db, [c.id for c in page])

    return ContactListResponse(
        items=[_to_contact_response(c, last_interaction_at=last_map.get(c.id)) for c in page],
        total=total,
    )


@router.post("", response_model=ContactResponse, status_code=status.HTTP_201_CREATED)
def create_contact(payload: ContactCreate, db: Session = Depends(get_db)) -> ContactResponse:
    email_norm = normalize_email(payload.email)
    phone_raw = payload.phone.strip() if payload.phone else None
    phone_norm = normalize_phone(phone_raw)

    duplicates = find_duplicate_contacts(db, phone=phone_raw, email=email_norm)

    contact = Contact(
        name=payload.name,
        email=email_norm,
        phone=phone_raw or None,
        phone_normalized=phone_norm,
        business_name=payload.business_name.strip() if payload.business_name else None,
        business_category=payload.business_category.strip() if payload.business_category else None,
        enquiry_source=payload.enquiry_source.strip() if payload.enquiry_source else None,
        service_interest=payload.service_interest,
        status=payload.status,
        notes=payload.notes,
        is_archived=False,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)

    return _to_contact_response(contact, duplicate_warnings=duplicates)


@router.get("/{contact_id}", response_model=ContactResponse)
def get_contact(contact_id: uuid.UUID, db: Session = Depends(get_db)) -> ContactResponse:
    contact = _get_contact_or_404(db, contact_id)
    last_map = _get_last_interaction_map(db, [contact.id])
    return _to_contact_response(contact, last_interaction_at=last_map.get(contact.id))


@router.patch("/{contact_id}", response_model=ContactResponse)
def update_contact(
    contact_id: uuid.UUID, payload: ContactUpdate, db: Session = Depends(get_db)
) -> ContactResponse:
    contact = _get_contact_or_404(db, contact_id)
    data = payload.model_dump(exclude_unset=True)

    if "name" in data and data["name"] is not None:
        contact.name = data["name"]
    if "email" in data:
        contact.email = normalize_email(data["email"])
    if "phone" in data:
        raw_phone = data["phone"].strip() if data["phone"] else None
        contact.phone = raw_phone or None
        contact.phone_normalized = normalize_phone(contact.phone)
    if "business_name" in data:
        contact.business_name = data["business_name"].strip() if data["business_name"] else None
    if "business_category" in data:
        contact.business_category = data["business_category"].strip() if data["business_category"] else None
    if "enquiry_source" in data:
        contact.enquiry_source = data["enquiry_source"].strip() if data["enquiry_source"] else None
    if "service_interest" in data and data["service_interest"] is not None:
        contact.service_interest = data["service_interest"]
    if "status" in data and data["status"] is not None:
        contact.status = data["status"]
    if "notes" in data:
        contact.notes = data["notes"]

    duplicates = find_duplicate_contacts(
        db,
        phone=contact.phone,
        email=contact.email,
        exclude_contact_id=contact.id,
    )

    db.commit()
    db.refresh(contact)
    last_map = _get_last_interaction_map(db, [contact.id])
    return _to_contact_response(
        contact,
        last_interaction_at=last_map.get(contact.id),
        duplicate_warnings=duplicates,
    )


@router.post("/{contact_id}/archive", response_model=ContactResponse)
def archive_contact(contact_id: uuid.UUID, db: Session = Depends(get_db)) -> ContactResponse:
    contact = _get_contact_or_404(db, contact_id)
    contact.is_archived = True
    db.commit()
    db.refresh(contact)
    last_map = _get_last_interaction_map(db, [contact.id])
    return _to_contact_response(contact, last_interaction_at=last_map.get(contact.id))


@router.post("/{contact_id}/unarchive", response_model=ContactResponse)
def unarchive_contact(contact_id: uuid.UUID, db: Session = Depends(get_db)) -> ContactResponse:
    contact = _get_contact_or_404(db, contact_id)
    contact.is_archived = False
    db.commit()
    db.refresh(contact)
    last_map = _get_last_interaction_map(db, [contact.id])
    return _to_contact_response(contact, last_interaction_at=last_map.get(contact.id))

