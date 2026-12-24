import re
from typing import Optional


LEAD_STATUSES = [
    "New",
    "Contacted",
    "Requirement Gathering",
    "Interested",
    "Proposal / Discussion",
    "Converted",
    "Not Interested",
    "On Hold",
]

ACTIVITY_TYPES = [
    "Phone call",
    "Meeting",
    "Email",
    "Message",
    "Requirement update",
    "Service discussion",
    "Follow-up",
    "Internal personal note",
]

FOLLOW_UP_CATEGORIES = [
    "Initial contact",
    "Requirement clarification",
    "Service discussion",
    "Proposal follow-up",
    "Meeting confirmation",
    "Pending response",
    "Existing client check-in",
]

PRIORITIES = ["Low", "Medium", "High"]

FOLLOW_UP_STATUSES = ["Pending", "Completed", "Cancelled"]

TASK_STATUSES = ["Pending", "Completed"]


def normalize_phone(phone: Optional[str]) -> Optional[str]:
    """Strip non-digit characters from a phone number for reliable search and duplicate checks."""
    if not phone:
        return None
    digits = re.sub(r"\D", "", phone)
    return digits or None


def normalize_email(email: Optional[str]) -> Optional[str]:
    """Trim and lowercase an email address."""
    if not email:
        return None
    cleaned = email.strip().lower()
    return cleaned or None

