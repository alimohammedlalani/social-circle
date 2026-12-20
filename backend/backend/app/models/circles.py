from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, CheckConstraint, Column, UniqueConstraint
from sqlmodel import Field, SQLModel

from app.models.common import new_id, utc_now


class Cohort(SQLModel, table=True):
    __tablename__ = "cohorts"
    __table_args__ = (CheckConstraint("target_size BETWEEN 2 AND 12", name="target_size_bounds"),)
    id: str = Field(default_factory=new_id, primary_key=True)
    start_at: datetime
    status: str = "forming"
    target_size: int = 6
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class CohortEntry(SQLModel, table=True):
    __tablename__ = "cohort_entries"
    cohort_id: str = Field(foreign_key="cohorts.id", primary_key=True)
    user_id: str = Field(foreign_key="users.id", primary_key=True, index=True)
    status: str = "waiting"
    joined_at: datetime = Field(default_factory=utc_now)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Circle(SQLModel, table=True):
    __tablename__ = "circles"
    id: str = Field(default_factory=new_id, primary_key=True)
    cohort_id: str = Field(foreign_key="cohorts.id", index=True)
    name: str
    language: str
    shared_interests: list[str] = Field(
        default_factory=list, sa_column=Column(JSON, nullable=False)
    )
    brief_text: str | None = None
    match_explanation: dict[str, object] = Field(
        default_factory=dict, sa_column=Column(JSON, nullable=False)
    )
    status: str = "forming"
    start_at: datetime
    kind: str = "cohort"
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Membership(SQLModel, table=True):
    __tablename__ = "memberships"
    __table_args__ = (UniqueConstraint("circle_id", "user_id"),)
    id: str = Field(default_factory=new_id, primary_key=True)
    circle_id: str = Field(foreign_key="circles.id", index=True)
    user_id: str = Field(foreign_key="users.id", index=True)
    status: str = "active"
    opt_ins: dict[str, object] = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    consent_fields: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    joined_at: datetime = Field(default_factory=utc_now)
    left_at: datetime | None = None
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class CircleState(SQLModel, table=True):
    __tablename__ = "circle_state"
    __table_args__ = (
        CheckConstraint("stage BETWEEN 1 AND 5", name="stage_bounds"),
        CheckConstraint("facilitation_level BETWEEN 0 AND 3", name="facilitation_level_bounds"),
    )
    circle_id: str = Field(foreign_key="circles.id", primary_key=True)
    stage: int = 1
    week: int = 0
    facilitation_level: int = 3
    health_flags: dict[str, bool] = Field(
        default_factory=dict, sa_column=Column(JSON, nullable=False)
    )
    clock_offset_seconds: int = 0
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
