from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.deps import CurrentUser, SessionDep
from app.services.chat import _require_member
from app.services.facilitator import tick

router = APIRouter(tags=["circles"])


class HelpRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


@router.post("/circles/{circle_id}/help", status_code=202)
def help_request(
    circle_id: str, payload: HelpRequest, user: CurrentUser, session: SessionDep
) -> dict[str, str]:
    _require_member(session, circle_id, user.id)
    tick(session, circle_id, "help_requested", payload.text)
    return {"status": "received"}
