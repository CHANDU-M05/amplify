from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    """Basic liveness check."""
    return {"status": "ok", "app": "AMPLIFY"}

