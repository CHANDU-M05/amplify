from fastapi.testclient import TestClient

from app.core.config import get_settings


def test_health_check(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "app": "AMPLIFY"}


def test_auth_flow_and_settings_protection(client: TestClient) -> None:
    # Protected route should reject unauthenticated requests
    unauth = client.get("/api/settings")
    assert unauth.status_code == 401

    # Wrong password should fail
    bad_login = client.post("/api/auth/login", json={"password": "wrong-password"})
    assert bad_login.status_code == 401

    # Correct password should set session cookie
    password = get_settings().app_password
    login = client.post("/api/auth/login", json={"password": password})
    assert login.status_code == 200
    assert login.json() == {"authenticated": True, "user": "owner"}

    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["authenticated"] is True

    # Default settings should initialize with Asia/Kolkata
    settings_res = client.get("/api/settings")
    assert settings_res.status_code == 200
    data = settings_res.json()
    assert data["timezone"] == "Asia/Kolkata"
    assert len(data["service_catalog"]) >= 1

    # Invalid timezone should be rejected
    bad_tz = client.put(
        "/api/settings",
        json={"timezone": "Invalid/Zone", "service_catalog": [], "preferences": {}},
    )
    assert bad_tz.status_code == 422

    # Logout should clear session
    logout = client.post("/api/auth/logout")
    assert logout.status_code == 200
    assert client.get("/api/auth/me").status_code == 401

