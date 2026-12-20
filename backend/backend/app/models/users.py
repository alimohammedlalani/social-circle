from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel

from app.models.common import new_id, utc_now


class User(SQLModel, table=True):
    __tablename__ = "users"
    id: str = Field(default_factory=new_id, primary_key=True)
    email: str = Field(unique=True, index=True)
    display_name: str
    college: str
    year_band: str
    language: str
    # Nullable only for legacy/magic-link accounts created before password auth.
    password_hash: str | None = None
    verified: bool = False
    is_demo: bool = False
    is_admin: bool = False
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Profile(SQLModel, table=True):
    __tablename__ = "profiles"
    user_id: str = Field(foreign_key="users.id", primary_key=True)
    interests: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    adjacent_interests: list[str] = Field(
        default_factory=list, sa_column=Column(JSON, nullable=False)
    )
    goal: str
    availability: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    initiator_style: str
    shared_fields: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    summary: str | None = None
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
