import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import ai, auth, backup, contacts, dashboard, export, follow_ups, health, interactions, settings, tasks
from app.core.config import get_settings

logger = logging.getLogger("amplify")

app_settings = get_settings()

app = FastAPI(
    title="AMPLIFY API",
    description="Personal Client Relationship & Productivity Assistant API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(settings.router, prefix="/api")
app.include_router(contacts.router, prefix="/api")
app.include_router(interactions.router, prefix="/api")
app.include_router(follow_ups.router, prefix="/api")
app.include_router(tasks.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(ai.router, prefix="/api")
app.include_router(export.router, prefix="/api")
app.include_router(backup.router, prefix="/api")


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Ensure unhandled exceptions never leak stack traces or secrets to clients."""
    logger.error("Unhandled server error: %s", type(exc).__name__)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})

