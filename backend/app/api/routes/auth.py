from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.security import create_csrf_token, create_session_token, require_auth, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    password: str


class AuthStatusResponse(BaseModel):
    authenticated: bool
    user: str


@router.post("/login", response_model=AuthStatusResponse)
def login(payload: LoginRequest, response: Response) -> AuthStatusResponse:
    """Authenticate the single user and set an HTTP-only session cookie plus CSRF cookie."""
    if not verify_password(payload.password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid password")

    settings = get_settings()
    token = create_session_token("owner")
    csrf_token = create_csrf_token()
    is_prod = settings.app_env == "production"

    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=is_prod,
        max_age=settings.session_max_age_seconds,
        path="/",
    )
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=is_prod,
        max_age=settings.session_max_age_seconds,
        path="/",
    )
    return AuthStatusResponse(authenticated=True, user="owner")


@router.post("/logout")
def logout(response: Response) -> dict[str, bool]:
    """Clear the session and CSRF cookies."""
    settings = get_settings()
    response.delete_cookie(key=settings.session_cookie_name, path="/")
    response.delete_cookie(key=settings.csrf_cookie_name, path="/")
    return {"authenticated": False}


@router.get("/me", response_model=AuthStatusResponse)
def get_me(user: str = Depends(require_auth)) -> AuthStatusResponse:
    """Verify current authentication status."""
    return AuthStatusResponse(authenticated=True, user=user)
