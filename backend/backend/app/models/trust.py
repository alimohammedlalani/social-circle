from __future__ import annotations

from datetime import datetime

from sqlalchemy import CheckConstraint
from sqlmodel import Field, SQLModel

from app.models.common import new_id, utc_now


class Block(SQLModel, table=True):
    __tablename__ = "blocks"
    __table_args__ = (CheckConstraint("blocker_id != blocked_id", name="not_self"),)
    blocker_id: str = Field(foreign_key="users.id", primary_key=True)
    blocked_id: str = Field(foreign_key="users.id", primary_key=True, index=True)
    created_at: datetime = Field(default_factory=utc_now)


class AIMemoryItem(SQLModel, table=True):
    __tablename__ = "ai_memory_items"
    id: str = Field(default_factory=new_id, primary_key=True)
    user_id: str = Field(foreign_key="users.id", index=True)
    circle_id: str = Field(foreign_key="circles.id", index=True)
    key: str
    value: str
    deleted: bool = False
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
