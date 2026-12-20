from fastapi import APIRouter

from app.deps import CurrentUser, SessionDep
from app.schemas.auth import MeResponse, ProfileResponse, UserResponse

router = APIRouter(tags=["users"])


@router.get("/me", response_model=MeResponse)
def me(user: CurrentUser, session: SessionDep) -> MeResponse:
    from app.repositories.profiles import by_user_id

    profile = by_user_id(session, user.id)
    return MeResponse(
        user=UserResponse.model_validate(user, from_attributes=True),
        profile=ProfileResponse.model_validate(profile, from_attributes=True) if profile else None,
        flags={"is_admin": user.is_admin, "is_demo": user.is_demo, "verified": user.verified},
    )
