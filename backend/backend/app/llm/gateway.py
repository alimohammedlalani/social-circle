from __future__ import annotations

import json
import logging
import time
from typing import Any, TypeVar, overload

import httpx
from pydantic import BaseModel

from app.config import get_settings
from app.llm.fallbacks import fallback
from app.llm.prompts import data_block, system_prompt

logger = logging.getLogger("stcircles.llm")
T = TypeVar("T", bound=BaseModel)


@overload
def generate(task: str, context: object, schema: type[T]) -> T: ...


@overload
def generate(task: str, context: object, schema: None = None) -> dict[str, Any]: ...


def generate(task: str, context: object, schema: type[T] | None = None) -> T | dict[str, Any]:
    """Execute one guarded LLM task, or return its deterministic fallback."""
    result, _used_fallback, _task = generate_with_meta(task, context)
    if schema is not None:
        return schema.model_validate(result)
    return result


def generate_with_meta(
    task: str, context: object
) -> tuple[dict[str, Any], bool, str]:
    """Execute one guarded LLM task and return (result, used_fallback, task)."""
    started_at = time.perf_counter()
    settings = get_settings()
    used_fallback = settings.llm_mock
    result: dict[str, Any]
    try:
        result = fallback(task, context) if settings.llm_mock else _gemini_result(task, context)
        if not output_is_safe(result, context):
            used_fallback = True
            logger.warning(json.dumps({"event": "llm_unsafe_output_fallback", "task": task}))
            result = fallback(task, context)
    except Exception as exc:
        used_fallback = True
        logger.warning(
            json.dumps({"event": "llm_fallback", "task": task, "reason": type(exc).__name__})
        )
        result = fallback(task, context)
    finally:
        logger.info(
            json.dumps(
                {
                    "task": task,
                    "latency_ms": round((time.perf_counter() - started_at) * 1000, 2),
                    "used_fallback": used_fallback,
                }
            )
        )
    return result, used_fallback, task


def _gemini_result(task: str, context: object) -> dict[str, Any]:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.llm_model}:generateContent"
    body = {
        "systemInstruction": {"parts": [{"text": system_prompt(task)}]},
        "contents": [{"role": "user", "parts": [{"text": data_block(context)}]}],
        "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": 500},
    }
    response: httpx.Response | None = None
    for attempt in range(2):
        try:
            response = httpx.post(
                url,
                params={"key": settings.gemini_api_key},
                json=body,
                timeout=settings.llm_timeout_seconds,
            )
            response.raise_for_status()
            break
        except httpx.HTTPError:
            if attempt == 1:
                raise
    if response is None:
        raise RuntimeError("Gemini did not return a response")
    payload = response.json()
    text = payload["candidates"][0]["content"]["parts"][0]["text"]
    decoded = json.loads(text)
    if not isinstance(decoded, dict):
        raise ValueError("LLM response must be an object")
    return decoded


def generate_approved_text(*, fallback: str) -> str:
    """Return scripted copy in mock mode; real provider integration belongs here."""
    if get_settings().llm_mock:
        return fallback
    raise NotImplementedError("LLM provider integration has not been configured.")


def output_is_safe(result: dict[str, Any], context: object) -> bool:
    text = str(result.get("text", "")).lower()
    banned = ("is quiet", "feels lonely", "seems anxious", "you are friends", "best friends")
    if any(phrase in text for phrase in banned):
        return False
    if isinstance(context, dict):
        return not any(str(value).lower() in text for value in context.get("unshared_fields", []))
    return True
