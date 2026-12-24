import json
from typing import Any, Type, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings

T = TypeVar("T", bound=BaseModel)


class AIProviderError(Exception):
    """Base error for AI provider failures."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class GeminiProvider:
    """Minimal, stateless Gemini REST client with strict timeouts and JSON validation."""

    BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: Type[T],
    ) -> tuple[T, dict[str, Any]]:
        settings = get_settings()
        if not settings.gemini_api_key:
            raise AIProviderError(
                503,
                "AI provider is not configured (missing GEMINI_API_KEY). Your notes have been preserved for manual entry.",
            )

        url = f"{self.BASE_URL}/{settings.gemini_model}:generateContent"
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "responseMimeType": "application/json",
            },
        }

        try:
            with httpx.Client(timeout=settings.gemini_timeout_seconds) as client:
                response = client.post(
                    url,
                    params={"key": settings.gemini_api_key},
                    json=payload,
                )
        except httpx.TimeoutException as exc:
            raise AIProviderError(
                504,
                "AI request timed out. Your original notes have been preserved.",
            ) from exc
        except httpx.RequestError as exc:
            raise AIProviderError(
                503,
                "Unable to reach AI provider. Your original notes have been preserved.",
            ) from exc

        if response.status_code == 429:
            raise AIProviderError(
                429,
                "AI provider rate limit reached. Please wait a moment and try again; your notes are preserved.",
            )
        if response.status_code >= 400:
            raise AIProviderError(
                502,
                f"AI provider returned error ({response.status_code}). Your notes have been preserved.",
            )

        try:
            body = response.json()
            raw_text = body["candidates"][0]["content"]["parts"][0]["text"]
            parsed_json = json.loads(raw_text)
            validated = response_model.model_validate(parsed_json)
        except (KeyError, IndexError, TypeError, json.JSONDecodeError, ValidationError) as exc:
            raise AIProviderError(
                502,
                "AI returned an invalid or malformed response. Your original notes have been preserved.",
            ) from exc

        meta = {
            "provider": "gemini",
            "model": settings.gemini_model,
        }
        return validated, meta


def get_ai_provider() -> GeminiProvider:
    return GeminiProvider()

