from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, Column, UniqueConstraint
from sqlmodel import Field, SQLModel

from app.models.common import new_id, utc_now


class Community(SQLModel, table=True):
    __tablename__ = "communities"
    id: str = Field(default_factory=new_id, primary_key=True)
    name: str = Field(unique=True)
    description: str
    interest_tags: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    created_by: str = Field(foreign_key="users.id", index=True)
    is_demo: bool = False
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class CommunityMember(SQLModel, table=True):
    __tablename__ = "community_members"
    __table_args__ = (UniqueConstraint("community_id", "user_id"),)
    community_id: str = Field(foreign_key="communities.id", primary_key=True)
    user_id: str = Field(foreign_key="users.id", primary_key=True, index=True)
    joined_at: datetime = Field(default_factory=utc_now)
    created_at: datetime = Field(default_factory=utc_now)


class Thread(SQLModel, table=True):
    __tablename__ = "threads"
    id: str = Field(default_factory=new_id, primary_key=True)
    community_id: str = Field(foreign_key="communities.id", index=True)
    author_id: str = Field(foreign_key="users.id", index=True)
    title: str
    body: str
    pinned: bool = False
    kind: str = "discussion"
    moderation_status: str = "clean"
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Reply(SQLModel, table=True):
    __tablename__ = "replies"
    id: str = Field(default_factory=new_id, primary_key=True)
    thread_id: str = Field(foreign_key="threads.id", index=True)
    author_id: str = Field(foreign_key="users.id", index=True)
    body: str
    helped_asker: bool = False
    moderation_status: str = "clean"
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Thanks(SQLModel, table=True):
    __tablename__ = "thanks"
    id: str = Field(default_factory=new_id, primary_key=True)
    from_user: str = Field(foreign_key="users.id", index=True)
    to_user: str = Field(foreign_key="users.id", index=True)
    note: str
    ref_type: str | None = None
    ref_id: str | None = None
    created_at: datetime = Field(default_factory=utc_now)


class ProjectPost(SQLModel, table=True):
    __tablename__ = "project_posts"
    id: str = Field(default_factory=new_id, primary_key=True)
    community_id: str = Field(foreign_key="communities.id", index=True)
    author_id: str = Field(foreign_key="users.id", index=True)
    title: str
    looking_for: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    status: str = "open"
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class ProjectJoin(SQLModel, table=True):
    __tablename__ = "project_joins"
    post_id: str = Field(foreign_key="project_posts.id", primary_key=True)
    user_id: str = Field(foreign_key="users.id", primary_key=True, index=True)
    created_at: datetime = Field(default_factory=utc_now)
