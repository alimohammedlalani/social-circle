from __future__ import annotations

from datetime import datetime

from sqlalchemy import BigInteger, Column, Index, Integer, UniqueConstraint
from sqlmodel import Field, SQLModel

from app.models.common import new_id, utc_now


class Message(SQLModel, table=True):
    __tablename__ = "messages"
    __table_args__ = (
        UniqueConstraint("circle_id", "sender_id", "client_msg_id"),
        Index("ix_messages_circle_id_id", "circle_id", "id"),
    )
    id: int | None = Field(
        default=None,
        sa_column=Column(
            BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True
        ),
    )
    circle_id: str = Field(foreign_key="circles.id", index=True)
    sender_type: str
    sender_id: str | None = Field(default=None, foreign_key="users.id", index=True)
    parent_id: int | None = Field(default=None, foreign_key="messages.id", index=True)
    client_msg_id: str | None = None
    content: str
    moderation_status: str = "clean"
    created_at: datetime = Field(default_factory=utc_now)


class Activity(SQLModel, table=True):
    __tablename__ = "activities"
    id: str = Field(default_factory=new_id, primary_key=True)
    circle_id: str = Field(foreign_key="circles.id", index=True)
    type: str
    title: str
    prompt: str
    scheduled_at: datetime
    status: str = "scheduled"
    initiated_by: str
    starter_user_id: str | None = Field(default=None, foreign_key="users.id", index=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class ActivityTurn(SQLModel, table=True):
    __tablename__ = "activity_turns"
    __table_args__ = (UniqueConstraint("activity_id", "user_id"),)
    id: str = Field(default_factory=new_id, primary_key=True)
    activity_id: str = Field(foreign_key="activities.id", index=True)
    user_id: str = Field(foreign_key="users.id", index=True)
    order_no: int
    response: str | None = None
    skipped: bool = False
    reply_to_turn_id: str | None = Field(default=None, foreign_key="activity_turns.id", index=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class FacilitatorEvent(SQLModel, table=True):
    __tablename__ = "facilitator_events"
    id: int | None = Field(
        default=None,
        sa_column=Column(
            BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True
        ),
    )
    circle_id: str = Field(foreign_key="circles.id", index=True)
    event_type: str
    permitted_action: str
    generated_text: str
    used_fallback: bool = False
    status: str = "posted"
    created_at: datetime = Field(default_factory=utc_now)
