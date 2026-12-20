from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, CheckConstraint, Column
from sqlmodel import Field, SQLModel

from app.models.common import new_id, utc_now


class ComfortCheck(SQLModel, table=True):
    __tablename__ = "comfort_checks"
    __table_args__ = (CheckConstraint("score BETWEEN 1 AND 5", name="score_bounds"),)
    id: str = Field(default_factory=new_id, primary_key=True)
    user_id: str = Field(foreign_key="users.id", index=True)
    circle_id: str = Field(foreign_key="circles.id", index=True)
    week: int
    score: int
    created_at: datetime = Field(default_factory=utc_now)


class OnboardingMessage(SQLModel, table=True):
    __tablename__ = "onboarding_messages"
    id: str = Field(default_factory=new_id, primary_key=True)
    user_id: str = Field(foreign_key="users.id", index=True)
    role: str
    content: str
    created_at: datetime = Field(default_factory=utc_now)


class Report(SQLModel, table=True):
    __tablename__ = "reports"
    id: str = Field(default_factory=new_id, primary_key=True)
    reporter_id: str = Field(foreign_key="users.id", index=True)
    target_user_id: str | None = Field(default=None, foreign_key="users.id", index=True)
    target_message_id: int | None = Field(default=None, foreign_key="messages.id", index=True)
    circle_id: str | None = Field(default=None, foreign_key="circles.id", index=True)
    category: str
    note: str | None = None
    status: str = "open"
    outcome: str | None = None
    triage: dict[str, object] | None = Field(default=None, sa_column=Column(JSON, nullable=True))
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
