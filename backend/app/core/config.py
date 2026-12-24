from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=(ROOT_DIR / ".env", Path(".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "AMPLIFY"
    app_env: str = "development"
    app_secret_key: str = "change-this-to-a-long-random-secret-key"
    app_password: str = "amplify-dev-password"
    app_password_hash: str = ""
    session_cookie_name: str = "amplify_session"
    csrf_cookie_name: str = "amplify_csrf"
    session_max_age_seconds: int = 60 * 60 * 24 * 7  # 7 days

    database_url: str = f"sqlite:///{(ROOT_DIR / 'amplify.db').as_posix()}"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_timeout_seconds: float = 25.0

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

