from fastapi.testclient import TestClient

from app.core.config import get_settings


def test_full_15_step_release_walkthrough(client: TestClient) -> None:
    """Automated verification of the complete 15-step MVP release workflow."""
    # 1. Sign in
    login = client.post("/api/auth/login", json={"password": get_settings().app_password})
    assert login.status_code == 200

    # 2. Create contact using only a name
    c_res = client.post("/api/contacts", json={"name": "Rohan Verma"})
    assert c_res.status_code == 201
    cid = c_res.json()["id"]

    # 3. Add business, email, phone, and service interests
    upd = client.patch(
        f"/api/contacts/{cid}",
        json={
            "business_name": "Verma Studio",
            "email": "rohan@vermastudio.in",
            "phone": "+91 98222 11100",
            "service_interest": ["Website Development"],
        },
    )
    assert upd.status_code == 200
    assert upd.json()["phone_normalized"] == "919822211100"

    # 4. Record a call
    inter = client.post(
        "/api/interactions",
        json={
            "contact_id": cid,
            "activity_type": "Phone call",
            "summary": "Discussed responsive website redesign",
            "outcome": "Requested quote",
            "next_action": "Follow up tomorrow",
        },
    )
    assert inter.status_code == 201

    # 5. Schedule a follow-up for today
    today_str = client.get("/api/dashboard/today").json()["today_date"]
    fu = client.post(
        "/api/follow-ups",
        json={
            "contact_id": cid,
            "title": "Send website quote",
            "due_date": today_str,
            "category": "Proposal follow-up",
        },
    )
    assert fu.status_code == 201
    fuid = fu.json()["id"]

    # 6. View on Today dashboard
    dash = client.get("/api/dashboard/today").json()
    assert any(f["id"] == fuid for f in dash["today_follow_ups"])

    # 7 & 8. Complete follow-up -> verify exactly one interaction auto-logged (total 2)
    comp = client.post(f"/api/follow-ups/{fuid}/complete", json={"outcome": "Quote sent via email"})
    assert comp.status_code == 200
    hist = client.get("/api/interactions", params={"contact_id": cid}).json()
    assert hist["total"] == 2

    # 9. Create and complete a task
    task = client.post(
        "/api/tasks",
        json={"contact_id": cid, "title": "Review Verma Studio requirements", "due_date": today_str},
    ).json()
    comp_task = client.post(f"/api/tasks/{task['id']}/complete")
    assert comp_task.status_code == 200
    assert comp_task.json()["completed_at"] is not None

    # 10. Search by normalized phone
    search = client.get("/api/contacts", params={"q": "9822211100"}).json()
    assert search["total"] == 1
    assert search["items"][0]["id"] == cid

    # 11. Archive and restore contact
    assert client.post(f"/api/contacts/{cid}/archive").json()["is_archived"] is True
    assert client.get("/api/contacts").json()["total"] == 0
    assert client.post(f"/api/contacts/{cid}/unarchive").json()["is_archived"] is False
    assert client.get("/api/contacts").json()["total"] == 1

    # 12. Review Activity feed
    assert client.get("/api/interactions").json()["total"] == 2

    # 13. Export JSON and CSV
    assert client.get("/api/export").status_code == 200
    assert client.get("/api/export/csv/contacts").status_code == 200

    # 14. Sign out and verify protected route
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/contacts").status_code == 401

