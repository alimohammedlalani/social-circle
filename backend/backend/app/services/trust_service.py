from typing import Any

from fastapi import HTTPException
from sqlmodel import Session

from app.llm.gateway import generate
from app.models.private import Report
from app.repositories.private.reports import add


def create_report(session: Session, reporter_id: str, values: dict[str, Any]) -> None:
    if values["category"] not in {"harassment", "spam", "unsafe", "off-topic", "other"}:
        raise HTTPException(status_code=422, detail="Invalid report category")
    if values.get("target_user_id") is None and values.get("target_message_id") is None:
        raise HTTPException(status_code=422, detail="A member or message target is required")
    values["triage"] = generate("R5", values)
    add(session, Report(reporter_id=reporter_id, **values))
