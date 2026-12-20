from fastapi import APIRouter

from app.deps import CurrentUser, SessionDep
from app.llm.gateway import generate
from app.repositories.private.onboarding import add_user_message
from app.repositories.profiles import update_or_create
from app.schemas.onboarding import (
    OnboardingExtractRequest,
    OnboardingExtractResponse,
    ProfileUpdateRequest,
)

router = APIRouter(tags=["onboarding"])


@router.post("/onboard/extract", response_model=OnboardingExtractResponse)
def extract(
    payload: OnboardingExtractRequest, user: CurrentUser, session: SessionDep
) -> OnboardingExtractResponse:
    add_user_message(session, user.id, payload.text)
    return generate("R1", {"text": payload.text}, OnboardingExtractResponse)


@router.put("/profile", status_code=204)
def update_profile(payload: ProfileUpdateRequest, user: CurrentUser, session: SessionDep) -> None:
    update_or_create(session, user.id, payload.model_dump())
