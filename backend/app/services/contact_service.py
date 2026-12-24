import uuid
from typing import Optional

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.normalization import normalize_email, normalize_phone
from app.models.contact import Contact
from app.schemas.contact import DuplicateMatch


def find_duplicate_contacts(
    db: Session,
    *,
    phone: Optional[str],
    email: Optional[str],
    exclude_contact_id: Optional[uuid.UUID] = None,
) -> list[DuplicateMatch]:
    """Find contacts matching normalized phone (exact or last-10-digits) or email."""
    phone_norm = normalize_phone(phone)
    email_norm = normalize_email(email)

    conditions = []
    if phone_norm:
        if len(phone_norm) >= 10:
            last10 = phone_norm[-10:]
            conditions.append(Contact.phone_normalized == phone_norm)
            conditions.append(Contact.phone_normalized.endswith(last10))
        else:
            conditions.append(Contact.phone_normalized == phone_norm)
    if email_norm:
        conditions.append(Contact.email == email_norm)

    if not conditions:
        return []

    stmt = select(Contact).where(or_(*conditions))
    if exclude_contact_id is not None:
        stmt = stmt.where(Contact.id != exclude_contact_id)

    matches: list[DuplicateMatch] = []
    for candidate in db.execute(stmt).scalars().all():
        matched_on: list[str] = []
        if phone_norm and candidate.phone_normalized:
            if candidate.phone_normalized == phone_norm or (
                len(phone_norm) >= 10
                and len(candidate.phone_normalized) >= 10
                and candidate.phone_normalized[-10:] == phone_norm[-10:]
            ):
                matched_on.append("phone")
        if email_norm and candidate.email and candidate.email == email_norm:
            matched_on.append("email")
        if matched_on:
            matches.append(
                DuplicateMatch(
                    id=candidate.id,
                    name=candidate.name,
                    business_name=candidate.business_name,
                    phone=candidate.phone,
                    email=candidate.email,
                    is_archived=candidate.is_archived,
                    matched_on=matched_on,
                )
            )
    return matches

