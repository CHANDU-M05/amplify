import base64
import hashlib
import hmac
import json
import os
import secrets
import sys
import time
from typing import Optional

from fastapi import Cookie, Header, HTTPException, Request, status

from app.core.config import get_settings

PBKDF2_ITERATIONS = 200_000


def hash_password(password: str, salt: Optional[bytes] = None) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256."""
    salt_bytes = salt or os.urandom(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${base64.b64encode(salt_bytes).decode()}${base64.b64encode(derived).decode()}"


def verify_password(plain_password: str) -> bool:
    """Verify the single-user password against APP_PASSWORD_HASH or APP_PASSWORD."""
    settings = get_settings()
    if settings.app_password_hash:
        try:
            algo, iter_str, salt_b64, hash_b64 = settings.app_password_hash.split("$", 3)
            if algo != "pbkdf2_sha256":
                return False
            iterations = int(iter_str)
            salt_bytes = base64.b64decode(salt_b64)
            expected = base64.b64decode(hash_b64)
            actual = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt_bytes, iterations)
            return hmac.compare_digest(actual, expected)
        except Exception:
            return False

    if settings.app_password:
        return hmac.compare_digest(plain_password, settings.app_password)
    return False


def create_session_token(subject: str = "owner") -> str:
    """Create an HMAC-SHA256 signed session token."""
    settings = get_settings()
    payload = {
        "sub": subject,
        "exp": int(time.time()) + settings.session_max_age_seconds,
    }
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8")).decode("ascii")
    sig = hmac.new(settings.app_secret_key.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256).digest()
    sig_b64 = base64.urlsafe_b64encode(sig).decode("ascii")
    return f"{payload_b64}.{sig_b64}"


def verify_session_token(token: str) -> Optional[dict]:
    """Verify signature and expiration of a session token."""
    settings = get_settings()
    try:
        payload_b64, sig_b64 = token.split(".", 1)
        expected_sig = hmac.new(
            settings.app_secret_key.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256
        ).digest()
        actual_sig = base64.urlsafe_b64decode(sig_b64.encode("ascii"))
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        payload = json.loads(base64.urlsafe_b64decode(payload_b64.encode("ascii")).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def create_csrf_token() -> str:
    """Create a cryptographically random CSRF token."""
    return secrets.token_urlsafe(32)


def require_auth(
    request: Request,
    amplify_session: Optional[str] = Cookie(default=None),
    amplify_csrf: Optional[str] = Cookie(default=None),
    x_csrf_token: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
) -> str:
    """
    FastAPI dependency enforcing single-user authentication via cookie or Bearer token.

    For cookie-authenticated state-changing requests (POST, PUT, PATCH, DELETE),
    enforces double-submit CSRF validation via the X-CSRF-Token header.
    """
    used_cookie = False
    token = amplify_session
    if token:
        used_cookie = True
    elif authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()

    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    payload = verify_session_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")

    if used_cookie and request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        if not amplify_csrf or not x_csrf_token or not hmac.compare_digest(amplify_csrf, x_csrf_token):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="CSRF token missing or invalid")

    return str(payload.get("sub", "owner"))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python -m app.core.security <password>")
        sys.exit(1)
    print(hash_password(sys.argv[1]))

