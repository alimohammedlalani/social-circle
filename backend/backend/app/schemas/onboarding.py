from pydantic import BaseModel, Field


class OnboardingExtractRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)


class OnboardingExtractResponse(BaseModel):
    interests: list[str]
    adjacent_interests: list[str]
    summary: str | None
    needs_clarification: bool


class ProfileUpdateRequest(BaseModel):
    interests: list[str] = Field(default_factory=list)
    adjacent_interests: list[str] = Field(default_factory=list)
    goal: str
    availability: list[str] = Field(default_factory=list)
    initiator_style: str
    shared_fields: list[str] = Field(default_factory=list)
    summary: str | None = None
    year_band: str | None = None
    language: str | None = None
