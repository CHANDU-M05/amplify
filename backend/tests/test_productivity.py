from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.time_utils import classify_due_date, local_today


def _login(client: TestClient) -> None:
    res = client.post("/api/auth/login", json={"password": get_settings().app_password})
    assert res.status_code == 200


def _create_contact(client: TestClient, name: str = "Vikram Shah") -> str:
    res = client.post("/api/contacts", json={"name": name, "business_name": "Shah Ventures"})
    assert res.status_code == 201
    return res.json()["id"]


def test_atomic_and_idempotent_follow_up_completion(client: TestClient) -> None:
    _login(client)
    contact_id = _create_contact(client)

    fu = client.post(
        "/api/follow-ups",
        json={
            "contact_id": contact_id,
            "title": "Proposal follow-up call",
            "category": "Proposal follow-up",
            "due_date": "2026-12-24",
            "priority": "High",
        },
    )
    assert fu.status_code == 201
    fu_id = fu.json()["id"]

    # 1. Completing a follow-up creates exactly one interaction
    comp1 = client.post(
        f"/api/follow-ups/{fu_id}/complete",
        json={"outcome": "Client approved scope", "next_action": "Send invoice"},
    )
    assert comp1.status_code == 200
    data1 = comp1.json()
    assert data1["status"] == "Completed"
    assert data1["outcome"] == "Client approved scope"
    assert data1["completed_interaction_id"] is not None

    # 2. Repeating the completion request does not create another interaction
    comp2 = client.post(
        f"/api/follow-ups/{fu_id}/complete",
        json={"outcome": "Duplicate retry", "next_action": "Should be ignored"},
    )
    assert comp2.status_code == 200
    data2 = comp2.json()
    assert data2["completed_interaction_id"] == data1["completed_interaction_id"]

    interactions = client.get("/api/interactions", params={"contact_id": contact_id}).json()
    assert interactions["total"] == 1
    assert interactions["items"][0]["id"] == data1["completed_interaction_id"]
    assert interactions["items"][0]["outcome"] == "Client approved scope"


def test_failed_transaction_rolls_back_follow_up_and_interaction(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _login(client)
    contact_id = _create_contact(client, "Rollback Test")

    fu = client.post(
        "/api/follow-ups",
        json={
            "contact_id": contact_id,
            "title": "Check budget",
            "category": "Requirement clarification",
            "due_date": "2026-12-24",
        },
    )
    assert fu.status_code == 201
    fu_id = fu.json()["id"]

    from sqlalchemy.orm import Session

    def failing_commit(self: Session) -> None:
        raise RuntimeError("Simulated DB commit failure")

    monkeypatch.setattr(Session, "commit", failing_commit)

    with pytest.raises(RuntimeError, match="Simulated DB commit failure"):
        client.post(f"/api/follow-ups/{fu_id}/complete", json={"outcome": "Should roll back"})

    monkeypatch.undo()

    # Neither follow-up status nor interaction should be persisted
    fu_after = client.get("/api/follow-ups", params={"contact_id": contact_id}).json()["items"][0]
    assert fu_after["status"] == "Pending"
    assert fu_after["completed_interaction_id"] is None
    assert client.get("/api/interactions", params={"contact_id": contact_id}).json()["total"] == 0


def test_reschedule_cancel_archive_and_tasks_dashboard(client: TestClient) -> None:
    _login(client)
    contact_id = _create_contact(client, "Ananya Iyer")

    # Log initial interaction
    client.post(
        "/api/interactions",
        json={"contact_id": contact_id, "activity_type": "Phone call", "summary": "Intro call"},
    )

    # Create 2 follow-ups: 1 overdue, 1 today (using IST today)
    ist_today = local_today(ZoneInfo("Asia/Kolkata"))
    overdue_date = date.fromordinal(ist_today.toordinal() - 2).isoformat()
    today_str = ist_today.isoformat()
    future_date = date.fromordinal(ist_today.toordinal() + 3).isoformat()

    fu1 = client.post(
        "/api/follow-ups",
        json={"contact_id": contact_id, "title": "Overdue check-in", "due_date": overdue_date},
    ).json()
    fu2 = client.post(
        "/api/follow-ups",
        json={"contact_id": contact_id, "title": "Cancel me", "due_date": today_str},
    ).json()

    # 4. Rescheduling preserves history
    resched = client.patch(f"/api/follow-ups/{fu1['id']}", json={"due_date": future_date})
    assert resched.status_code == 200
    assert resched.json()["due_date"] == future_date
    assert resched.json()["due_bucket"] == "upcoming"
    assert client.get("/api/interactions", params={"contact_id": contact_id}).json()["total"] == 1

    # 6. Cancelled activities do not appear as pending
    canc = client.post(f"/api/follow-ups/{fu2['id']}/cancel")
    assert canc.status_code == 200
    assert canc.json()["status"] == "Cancelled"
    pending = client.get("/api/follow-ups", params={"status": "Pending"}).json()
    assert all(item["id"] != fu2["id"] for item in pending["items"])

    # 8. Tasks can be completed and retain completed_at
    task = client.post(
        "/api/tasks",
        json={"contact_id": contact_id, "title": "Prepare website deck", "due_date": today_str, "priority": "High"},
    ).json()
    assert task["status"] == "Pending"
    assert task["due_bucket"] == "today"

    dash = client.get("/api/dashboard/today").json()
    assert dash["timezone"] == "Asia/Kolkata"
    assert dash["counts"]["today_tasks"] == 1
    assert dash["counts"]["upcoming_follow_ups"] == 1

    comp_task = client.post(f"/api/tasks/{task['id']}/complete").json()
    assert comp_task["status"] == "Completed"
    assert comp_task["completed_at"] is not None

    dash_after_task = client.get("/api/dashboard/today").json()
    assert dash_after_task["counts"]["today_tasks"] == 0

    # 7. Archived contacts retain historical activities, excluded from Today dashboard
    client.post(f"/api/contacts/{contact_id}/archive")
    dash_archived = client.get("/api/dashboard/today").json()
    assert dash_archived["counts"]["upcoming_follow_ups"] == 0
    assert client.get("/api/interactions", params={"contact_id": contact_id}).json()["total"] == 1
    assert client.get("/api/follow-ups", params={"contact_id": contact_id}).json()["total"] == 2


def test_asia_kolkata_midnight_boundary() -> None:
    ist = ZoneInfo("Asia/Kolkata")
    # 2026-12-24 18:29:59 UTC == 2026-12-24 23:59:59 IST
    before_midnight_utc = datetime(2026, 12, 24, 18, 29, 59, tzinfo=timezone.utc)
    # 2026-12-24 18:30:00 UTC == 2026-12-25 00:00:00 IST
    after_midnight_utc = datetime(2026, 12, 24, 18, 30, 0, tzinfo=timezone.utc)

    assert local_today(ist, before_midnight_utc) == date(2026, 12, 24)
    assert local_today(ist, after_midnight_utc) == date(2026, 12, 25)

    due = date(2026, 12, 24)
    assert classify_due_date(due, local_today(ist, before_midnight_utc)) == "today"
    assert classify_due_date(due, local_today(ist, after_midnight_utc)) == "overdue"

