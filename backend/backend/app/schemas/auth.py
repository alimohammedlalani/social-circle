from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class MagicLinkRequest(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class RegisterRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=10, max_length=128)
    college: str = Field(min_length=1, max_length=160)


class LoginRequest(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=1, max_length=128)


class MagicLinkResponse(BaseModel):
    message: str
    token: str | None = None


class VerifyRequest(BaseModel):
    token: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: str
    email: str
    display_name: str
    college: str
    year_band: str
    language: str
    verified: bool
    is_demo: bool
    is_admin: bool
    created_at: datetime


class ProfileResponse(BaseModel):
    user_id: str
    interests: list[str]
    adjacent_interests: list[str]
    goal: str
    availability: list[str]
    initiator_style: str
    shared_fields: list[str]
    summary: str | None


class MeResponse(BaseModel):
    user: UserResponse
    profile: ProfileResponse | None
    flags: dict[str, bool] = Field(default_factory=dict)
