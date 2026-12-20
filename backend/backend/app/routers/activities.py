from typing import Any

from fastapi import APIRouter, Response
from pydantic import BaseModel

from app.deps import CurrentUser, SessionDep
from app.services import activities
from app.services.connection_hub import hub

router = APIRouter(tags=["activities"])


class TurnRequest(BaseModel):
    response: str
    reply_to_turn_id: str | None = None


class ActivityCreate(BaseModel):
    type: str
    title: str
    prompt: str


@router.get("/circles/{circle_id}/activities/current")
def current(circle_id: str, user: CurrentUser, session: SessionDep) -> dict[str, Any]:
    return activities.current_payload(session, circle_id, user.id)


@router.post("/circles/{circle_id}/activities")
async def create(
    circle_id: str, payload: ActivityCreate, user: CurrentUser, session: SessionDep
) -> dict[str, Any]:
    created = activities.create_member_led(
        session, circle_id, user.id, payload.type, payload.title, payload.prompt
    )
    await hub.broadcast(circle_id, {"type": "activity_updated", "circle_id": circle_id})
    return activities.serialize_activity(session, created, user.id)


@router.post("/activities/{activity_id}/turn")
async def turn(
    activity_id: str, payload: TurnRequest, user: CurrentUser, session: SessionDep
) -> dict[str, Any]:
    updated = activities.take_turn(
        session, activity_id, user.id, payload.response, payload.reply_to_turn_id
    )
    await hub.broadcast(
        updated.circle_id, {"type": "activity_updated", "circle_id": updated.circle_id}
    )
    return activities.serialize_activity(session, updated, user.id)


@router.post("/activities/{activity_id}/skip", status_code=204)
async def skip(activity_id: str, user: CurrentUser, session: SessionDep) -> Response:
    updated = activities.skip(session, activity_id, user.id)
    await hub.broadcast(
        updated.circle_id, {"type": "activity_updated", "circle_id": updated.circle_id}
    )
    return Response(status_code=204)
