from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class CommunityResponse(BaseModel):
    id: str
    name: str
    description: str
    interest_tags: list[str]
    created_by: str
    is_demo: bool
    joined: bool = False


class CommunityCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=1000)
    interest_tags: list[str] = Field(min_length=1, max_length=8)


class ThreadResponse(BaseModel):
    id: str
    community_id: str
    author_id: str
    title: str
    body: str
    pinned: bool
    kind: str
    created_at: datetime


class ThreadCreate(BaseModel):
    title: str
    body: str
    kind: str = "discussion"


class ReplyResponse(BaseModel):
    id: str
    thread_id: str
    author_id: str
    body: str
    helped_asker: bool
    created_at: datetime


class ReplyCreate(BaseModel):
    body: str


class ThanksCreate(BaseModel):
    to_user: str
    note: str
    ref_type: str | None = None
    ref_id: str | None = None


class ThanksResponse(BaseModel):
    id: str
    from_user: str
    to_user: str
    note: str
    ref_type: str | None
    ref_id: str | None
    created_at: datetime


class ProjectCreate(BaseModel):
    title: str
    looking_for: list[str] = Field(min_length=1, max_length=8)


class ProjectResponse(BaseModel):
    id: str
    community_id: str
    author_id: str
    title: str
    looking_for: list[str]
    status: str
    created_at: datetime


class CircleResponse(BaseModel):
    id: str
    cohort_id: str
    name: str
    language: str
    shared_interests: list[str]
    brief_text: str | None
    status: str
    start_at: datetime
