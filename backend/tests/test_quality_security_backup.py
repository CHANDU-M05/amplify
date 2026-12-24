import csv
import io
import json
import tempfile
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Type
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.security import hash_password, verify_password, verify_session_token
from app.core.time_utils import classify_due_date, local_today
from app.main import app
from app.schemas.ai import SuggestedTaskItem, TaskExtractionOutput
from app.services.ai_provider import get_ai_provider
from app.services.backup_service import create_sqlite_backup, verify_sqlite_backup


def _login(client: TestClient) -> None:
    res = client.post("/api/auth/login", json={"password": get_settings().app_password})
    assert res.status_code == 200


# --- Phase A: Timezone Regression ---


def test_timezone_regression_mixed_date_only_and_timed_records(client: TestClient) -> None:
    _login(client)
    c_res = client.post("/api/contacts", json={"name": "TZ Regression Contact"})
    contact_id = c_res.json()["id"]

    ist = ZoneInfo("Asia/Kolkata")
    ist_today = local_today(ist)
    yesterday = date.fromordinal(ist_today.toordinal() - 1).isoformat()
    tomorrow = date.fromordinal(ist_today.toordinal() + 1).isoformat()

    # Date-only follow-up must preserve exact calendar date without shifting
    fu_date_only = client.post(
        "/api/follow-ups",
        json={"contact_id": contact_id, "title": "Date-only today", "due_date": ist_today.isoformat()},
    ).json()
    assert fu_date_only["due_date"] == ist_today.isoformat()
    assert fu_date_only["due_bucket"] == "today"

    # Timed activity at 2026-12-24T19:00:00Z -> 2026-12-25 00:30 IST (next day in IST!)
    fu_timed = client.post(
        "/api/follow-ups",
        json={"contact_id": contact_id, "title": "Midnight IST timed", "due_at": "2026-12-24T19:00:00Z"},
    ).json()
    assert fu_timed["due_date"] == "2026-12-25"

    # Mixed overdue & upcoming tasks
    client.post("/api/tasks", json={"contact_id": contact_id, "title": "Yesterday task", "due_date": yesterday})
    client.post("/api/tasks", json={"contact_id": contact_id, "title": "Tomorrow task", "due_date": tomorrow})

    dash = client.get("/api/dashboard/today").json()
    assert dash["timezone"] == "Asia/Kolkata"
    assert dash["today_date"] == ist_today.isoformat()
    assert dash["counts"]["overdue_tasks"] == 1
    assert dash["counts"]["today_follow_ups"] >= 1

    # Boundary helper check
    assert classify_due_date(date(2026, 12, 23), date(2026, 12, 24)) == "overdue"
    assert classify_due_date(date(2026, 12, 24), date(2026, 12, 24)) == "today"
    assert classify_due_date(date(2026, 12, 25), date(2026, 12, 24)) == "upcoming"


# --- Phase B: Security Review ---


def test_security_password_hash_csrf_and_protected_routes(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    # Password hashing verification
    pw_hash = hash_password("StrongPersonalPass!123")
    monkeypatch.setenv("APP_PASSWORD_HASH", pw_hash)
    get_settings.cache_clear()
    assert verify_password("StrongPersonalPass!123") is True
    assert verify_password("wrong") is False
    monkeypatch.delenv("APP_PASSWORD_HASH", raising=False)
    get_settings.cache_clear()

    # Tampered token rejected
    assert verify_session_token("invalid.token") is None

    # All private endpoints reject unauthenticated access
    for method, path in [
        ("GET", "/api/contacts"),
        ("GET", "/api/follow-ups"),
        ("GET", "/api/tasks"),
        ("GET", "/api/dashboard/today"),
        ("GET", "/api/ai/records"),
        ("GET", "/api/export"),
        ("GET", "/api/backup"),
        ("POST", "/api/backup"),
    ]:
        res = client.request(method, path)
        assert res.status_code == 401, f"{method} {path} should require auth"

    # Login sets HttpOnly session cookie + CSRF cookie
    login_res = client.post("/api/auth/login", json={"password": get_settings().app_password})
    assert login_res.status_code == 200
    set_cookie_header = " ".join(login_res.headers.get_list("set-cookie")).lower()
    assert "httponly" in set_cookie_header
    assert "samesite=lax" in set_cookie_header

    # Cookie-authenticated state-changing request WITHOUT X-CSRF-Token must fail with 403
    no_csrf = client.post("/api/contacts", json={"name": "Blocked"}, headers={"X-CSRF-Token": ""})
    assert no_csrf.status_code == 403

    bad_csrf = client.post("/api/contacts", json={"name": "Blocked"}, headers={"X-CSRF-Token": "wrong-token"})
    assert bad_csrf.status_code == 403

    # Valid CSRF token succeeds
    ok = client.post("/api/contacts", json={"name": "Allowed Contact"})
    assert ok.status_code == 201


def test_ai_task_approval_is_idempotent(client: TestClient) -> None:
    _login(client)
    contact_id = client.post("/api/contacts", json={"name": "AI Idempotency"}).json()["id"]

    class FakeTaskProvider:
        def generate_structured(self, **_kwargs: Any) -> tuple[BaseModel, dict[str, Any]]:
            return (
                TaskExtractionOutput(
                    suggested_tasks=[SuggestedTaskItem(title="Send portfolio", priority="High")],
                    notes_summary="1 task",
                ),
                {"provider": "gemini", "model": "gemini-2.5-flash"},
            )

    app.dependency_overrides[get_ai_provider] = lambda: FakeTaskProvider()
    try:
        rec = client.post(
            "/api/ai/extract-tasks",
            json={"notes": "Need to send portfolio", "contact_id": contact_id},
        ).json()
    finally:
        app.dependency_overrides.pop(get_ai_provider, None)

    first = client.post(
        f"/api/ai/records/{rec['id']}/approve-tasks",
        json={"contact_id": contact_id, "tasks": [{"title": "Send portfolio", "priority": "High"}]},
    )
    assert first.status_code == 200
    assert len(first.json()) == 1

    # Retrying approval must NOT create duplicate tasks
    second = client.post(
        f"/api/ai/records/{rec['id']}/approve-tasks",
        json={"contact_id": contact_id, "tasks": [{"title": "Send portfolio", "priority": "High"}]},
    )
    assert second.status_code == 200
    assert second.json()[0]["id"] == first.json()[0]["id"]
    assert client.get("/api/tasks").json()["total"] == 1


# --- Phase C: JSON & CSV Export ---


def test_complete_json_and_csv_exports_exclude_secrets(client: TestClient) -> None:
    _login(client)

    # Seed active + archived contacts, interaction, follow-up (completed & cancelled), task (completed)
    c1 = client.post("/api/contacts", json={"name": "Active Client", "business_name": "Alpha"}).json()
    c2 = client.post("/api/contacts", json={"name": "Archived Client", "business_name": "Beta"}).json()
    client.post(f"/api/contacts/{c2['id']}/archive")

    fu1 = client.post(
        "/api/follow-ups",
        json={"contact_id": c1["id"], "title": "Follow-up 1", "due_date": "2026-12-24"},
    ).json()
    client.post(f"/api/follow-ups/{fu1['id']}/complete", json={"outcome": "Done"})

    fu2 = client.post(
        "/api/follow-ups",
        json={"contact_id": c1["id"], "title": "Cancelled FU", "due_date": "2026-12-25"},
    ).json()
    client.post(f"/api/follow-ups/{fu2['id']}/cancel")

    t1 = client.post("/api/tasks", json={"contact_id": c1["id"], "title": "Task 1", "due_date": "2026-12-24"}).json()
    client.post(f"/api/tasks/{t1['id']}/complete")

    # JSON export
    json_res = client.get("/api/export")
    assert json_res.status_code == 200
    raw_text = json_res.text
    assert get_settings().app_password not in raw_text
    assert get_settings().app_secret_key not in raw_text

    data = json.loads(raw_text)
    assert len(data["contacts"]) == 2
    assert any(c["is_archived"] is True for c in data["contacts"])
    assert len(data["interactions"]) == 1
    assert len(data["follow_ups"]) == 2
    assert len(data["tasks"]) == 1
    assert data["tasks"][0]["due_date"] == "2026-12-24"

    # All 4 CSV exports
    for entity, expected_count in [("contacts", 2), ("interactions", 1), ("follow_ups", 2), ("tasks", 1)]:
        csv_res = client.get(f"/api/export/csv/{entity}")
        assert csv_res.status_code == 200
        assert "text/csv" in csv_res.headers["content-type"]
        rows = list(csv.DictReader(io.StringIO(csv_res.text)))
        assert len(rows) == expected_count


# --- Phase D: SQLite Online Backup & Separate Restore ---


def test_sqlite_online_backup_and_separate_restore(tmp_path: Path) -> None:
    from app.db.base import Base
    from app.models.contact import Contact
    from app.models.interaction import Interaction
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    active_db = tmp_path / "active_amplify.db"
    db_url = f"sqlite:///{active_db.as_posix()}"
    engine = create_engine(db_url, future=True)
    Base.metadata.create_all(bind=engine)

    with Session(engine) as db:
        c = Contact(name="Backup Verify Contact", business_name="Backup Co", service_interest=["SEO"])
        db.add(c)
        db.flush()
        db.add(
            Interaction(
                contact_id=c.id,
                activity_type="Phone call",
                summary="Confirmed backup test",
                occurred_at=datetime.now(timezone.utc),
            )
        )
        db.commit()
    engine.dispose()

    backup_dir = tmp_path / "backups"
    meta = create_sqlite_backup(db_url, backup_dir=backup_dir)
    backup_file = backup_dir / meta["filename"]
    assert backup_file.exists()
    assert meta["size_bytes"] > 0

    # Restore into a separate test database and verify integrity, FKs, schema, and counts
    restore_target = tmp_path / "restored" / "test_restore.db"
    report = verify_sqlite_backup(backup_file, restore_target)
    assert report["integrity"] == "ok"
    assert report["foreign_key_violations"] == 0
    assert report["counts"]["contacts"] == 1
    assert report["counts"]["interactions"] == 1
    assert active_db.exists()

