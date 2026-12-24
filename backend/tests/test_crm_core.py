from fastapi.testclient import TestClient

from app.core.config import get_settings


def _login(client: TestClient) -> None:
    res = client.post("/api/auth/login", json={"password": get_settings().app_password})
    assert res.status_code == 200


def test_contact_quick_add_edit_search_and_filters(client: TestClient) -> None:
    _login(client)

    # 1. Create a contact with only a name (Quick-add)
    res = client.post("/api/contacts", json={"name": "Aarav Mehta"})
    assert res.status_code == 201
    created = res.json()
    assert created["name"] == "Aarav Mehta"
    assert created["status"] == "New"
    assert created["is_archived"] is False
    assert created["duplicate_warnings"] == []
    contact_id = created["id"]

    # 2. Edit and retrieve contact details
    patch = client.patch(
        f"/api/contacts/{contact_id}",
        json={
            "phone": "+91 98765-43210",
            "email": "Aarav@AcmeDigital.in ",
            "business_name": "Acme Digital",
            "status": "Interested",
            "service_interest": ["Website Development", "SEO & Local Search"],
        },
    )
    assert patch.status_code == 200
    updated = patch.json()
    assert updated["phone_normalized"] == "919876543210"
    assert updated["email"] == "aarav@acmedigital.in"
    assert updated["status"] == "Interested"
    assert updated["service_interest"] == ["Website Development", "SEO & Local Search"]

    fetched = client.get(f"/api/contacts/{contact_id}")
    assert fetched.status_code == 200
    assert fetched.json()["business_name"] == "Acme Digital"

    # 3. Search by name, business, email, and normalized phone
    for query in ["Aarav", "Acme", "aarav@acmedigital", "9876543210"]:
        search_res = client.get("/api/contacts", params={"q": query})
        assert search_res.status_code == 200
        assert search_res.json()["total"] == 1
        assert search_res.json()["items"][0]["id"] == contact_id

    # Filter by status and service_interest
    status_res = client.get("/api/contacts", params={"status": "Interested"})
    assert status_res.json()["total"] == 1
    miss_res = client.get("/api/contacts", params={"status": "Converted"})
    assert miss_res.json()["total"] == 0
    svc_res = client.get("/api/contacts", params={"service_interest": "Website Development"})
    assert svc_res.json()["total"] == 1


def test_duplicate_detection_warns_without_blocking(client: TestClient) -> None:
    _login(client)

    first = client.post(
        "/api/contacts",
        json={
            "name": "Priya Nair",
            "phone": "+91 98111 22334",
            "email": "priya@sunrise.co",
            "business_name": "Sunrise Studio",
        },
    )
    assert first.status_code == 201

    # Pre-check duplicates endpoint using 10-digit local format
    dup_check = client.get(
        "/api/contacts/duplicates",
        params={"phone": "9811122334", "email": "PRIYA@SUNRISE.CO"},
    )
    assert dup_check.status_code == 200
    matches = dup_check.json()
    assert len(matches) == 1
    assert set(matches[0]["matched_on"]) == {"phone", "email"}

    # Creating a second contact with same office number should warn, NOT block
    second = client.post(
        "/api/contacts",
        json={
            "name": "Rohan Nair",
            "phone": "9811122334",
            "business_name": "Sunrise Studio",
        },
    )
    assert second.status_code == 201
    second_data = second.json()
    assert len(second_data["duplicate_warnings"]) == 1
    assert second_data["duplicate_warnings"][0]["matched_on"] == ["phone"]


def test_archive_restore_and_chronological_interactions(client: TestClient) -> None:
    _login(client)

    c_res = client.post("/api/contacts", json={"name": "Kiran Rao", "business_name": "Rao Logistics"})
    assert c_res.status_code == 201
    contact_id = c_res.json()["id"]

    # Record interactions out of chronological order
    i1 = client.post(
        "/api/interactions",
        json={
            "contact_id": contact_id,
            "activity_type": "Phone call",
            "summary": "Initial discovery call",
            "outcome": "Requested website redesign quote",
            "occurred_at": "2026-12-20T10:00:00Z",
        },
    )
    assert i1.status_code == 201

    i2 = client.post(
        "/api/interactions",
        json={
            "contact_id": contact_id,
            "activity_type": "Meeting",
            "summary": "Reviewed scope and timeline",
            "outcome": "Confirmed Q1 launch",
            "next_action": "Send proposal by Friday",
            "occurred_at": "2026-12-22T14:30:00Z",
        },
    )
    assert i2.status_code == 201

    i3 = client.post(
        "/api/interactions",
        json={
            "contact_id": contact_id,
            "activity_type": "Internal personal note",
            "summary": "Prefers WhatsApp updates over email",
            "occurred_at": "2026-12-21T09:00:00Z",
        },
    )
    assert i3.status_code == 201

    # Chronological order (newest first)
    hist = client.get("/api/interactions", params={"contact_id": contact_id})
    assert hist.status_code == 200
    items = hist.json()["items"]
    assert [item["summary"] for item in items] == [
        "Reviewed scope and timeline",
        "Prefers WhatsApp updates over email",
        "Initial discovery call",
    ]

    # Contact's last_interaction_at should reflect newest interaction
    contact_detail = client.get(f"/api/contacts/{contact_id}").json()
    assert contact_detail["last_interaction_at"].startswith("2026-12-22T14:30:00")

    # Archive contact -> hidden from default active list, history preserved
    arch = client.post(f"/api/contacts/{contact_id}/archive")
    assert arch.status_code == 200
    assert arch.json()["is_archived"] is True
    assert client.get("/api/contacts").json()["total"] == 0
    assert client.get("/api/contacts", params={"archived": "archived"}).json()["total"] == 1
    assert client.get("/api/interactions", params={"contact_id": contact_id}).json()["total"] == 3

    # Restore contact -> back in active list with full history
    rest = client.post(f"/api/contacts/{contact_id}/unarchive")
    assert rest.status_code == 200
    assert rest.json()["is_archived"] is False
    assert client.get("/api/contacts").json()["total"] == 1

    # Update and delete an interaction
    upd = client.patch(f"/api/interactions/{i3.json()['id']}", json={"summary": "Prefers WhatsApp"})
    assert upd.status_code == 200
    assert upd.json()["summary"] == "Prefers WhatsApp"

    dlt = client.delete(f"/api/interactions/{i3.json()['id']}")
    assert dlt.status_code == 204
    assert client.get("/api/interactions", params={"contact_id": contact_id}).json()["total"] == 2

