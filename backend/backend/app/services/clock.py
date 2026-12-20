from __future__ import annotations

from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlmodel import Session

from app.models.circles import Circle, CircleState


def now(session: Session, circle_id: str) -> datetime:
    state = session.get(CircleState, circle_id)
    if state is None:
        raise HTTPException(status_code=404, detail="Circle state not found")
    return datetime.now(UTC) + timedelta(seconds=state.clock_offset_seconds)


def advance(session: Session, circle_id: str, weeks: int) -> None:
    state = session.get(CircleState, circle_id)
    if state is None:
        raise HTTPException(status_code=404, detail="Circle state not found")
    state.clock_offset_seconds += weeks * 7 * 24 * 60 * 60
    session.add(state)
    session.commit()


def week_of(session: Session, circle: Circle) -> int:
    elapsed = now(session, circle.id) - circle.start_at
    return max(0, elapsed.days // 7)
