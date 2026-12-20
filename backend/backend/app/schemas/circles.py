from datetime import datetime

from pydantic import BaseModel, Field


class FormingMember(BaseModel):
    user_id: str
    first_name: str = "Member"
    is_demo: bool = False
    shared: dict[str, object]


class FormingResponse(BaseModel):
    status: str
    slots_joined: int
    target_size: int
    start_at: datetime
    members: list[FormingMember]


class CircleMember(BaseModel):
    user_id: str
    first_name: str = "Member"
    is_demo: bool = False
    shared: dict[str, object]


class CircleDetail(BaseModel):
    id: str
    cohort_id: str
    name: str
    language: str
    shared_interests: list[str]
    brief_text: str | None
    status: str
    start_at: datetime
    week: int = 0
    stage: int = 1
    facilitation_level: int = 3
    members: list[CircleMember]


class OptInRequest(BaseModel):
    voice: bool = False


class ContinuationRequest(BaseModel):
    continue_circle: bool


class LeaveResponse(BaseModel):
    suggestions: list[str] = Field(default_factory=lambda: ["Explore another Circle"])
