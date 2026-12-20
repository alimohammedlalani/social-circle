from typing import Any

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from app.config import get_settings
from app.deps import AdminUser, CurrentUser, SessionDep
from app.schemas.circles import (
    CircleDetail,
    ContinuationRequest,
    FormingResponse,
    LeaveResponse,
    OptInRequest,
)
from app.seed.seeder import seed_database
from app.services import circles, clock, facilitator

router = APIRouter(tags=["circles"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])


class ClockAdvanceRequest(BaseModel):
    circle_id: str
    weeks: int = Field(ge=1, le=6)


@admin_router.post("/demo/reset")
def reset_demo(_: AdminUser, session: SessionDep) -> dict[str, object]:
    if not get_settings().demo_admin_enabled:
        raise HTTPException(status_code=403, detail="Demo reset is disabled")
    from app.db import engine
    from app.models.users import User

    User.__table__.metadata.drop_all(engine)  # type: ignore[attr-defined]
    User.__table__.metadata.create_all(engine)  # type: ignore[attr-defined]
    counts = seed_database(session)
    return {"status": "reset", "counts": counts}


@admin_router.post("/demo/fill-cohort")
def fill_forming_cohort(_: AdminUser, session: SessionDep) -> dict[str, object]:
    if not get_settings().demo_admin_enabled:
        raise HTTPException(status_code=403, detail="Demo admin tools are disabled")
    from sqlmodel import select

    from app.models.circles import Cohort, CohortEntry
    from app.models.users import Profile, User

    cohort = session.exec(select(Cohort).where(Cohort.status == "forming")).first()
    if cohort is None:
        raise HTTPException(status_code=404, detail="No forming cohort found")
    current_entries = list(
        session.exec(
            select(CohortEntry).where(
                CohortEntry.cohort_id == cohort.id, CohortEntry.status == "waiting"
            )
        ).all()
    )
    already_in = {e.user_id for e in current_entries}
    slots_left = max(0, cohort.target_size - len(current_entries))
    if slots_left == 0:
        return {"added": 0, "slots_joined": len(current_entries)}

    candidates = session.exec(
        select(User).where(User.is_demo == True, User.is_admin == False)  # noqa: E712
    ).all()
    added = 0
    for user in candidates:
        if added >= min(3, slots_left):
            break
        if user.id in already_in:
            continue
        prof = session.get(Profile, user.id)
        if prof is None:
            continue
        # Only add compatible English-speaking demo members (never force a bad match)
        if user.language != "English" or not (
            {"Sat evening", "Weekday evening"} & set(prof.availability)
        ):
            continue
        session.add(CohortEntry(cohort_id=cohort.id, user_id=user.id, status="waiting"))
        already_in.add(user.id)
        added += 1
    session.commit()
    return {"added": added, "slots_joined": len(already_in)}


@admin_router.post("/clock/advance")
def advance_clock(
    payload: ClockAdvanceRequest, _: AdminUser, session: SessionDep
) -> dict[str, Any]:
    clock.advance(session, payload.circle_id, payload.weeks)
    event = facilitator.tick(session, payload.circle_id)
    return {
        "circle_id": payload.circle_id,
        "event_status": event.status,
        "event_type": event.event_type,
        "permitted_action": event.permitted_action,
    }


@router.get("/circles/forming", response_model=FormingResponse)
def forming(user: CurrentUser, session: SessionDep) -> dict[str, Any]:
    return circles.forming_state(session, user.id)


@admin_router.post("/matching/run", response_model=list[CircleDetail])
def matching_run(_: AdminUser, session: SessionDep) -> list[dict[str, Any]]:
    created = circles.run_matching(session)
    return [circles.admin_circle(session, circle.id) for circle in created]


@router.get("/circles/me", response_model=list[CircleDetail])
def my_circles(user: CurrentUser, session: SessionDep) -> list[dict[str, Any]]:
    return circles.my_circles(session, user.id)


@router.get("/circles/{circle_id}", response_model=CircleDetail)
def circle_detail(circle_id: str, user: CurrentUser, session: SessionDep) -> dict[str, Any]:
    return circles.member_safe_circle(session, circle_id, user.id)


@router.post("/circles/{circle_id}/leave", response_model=LeaveResponse)
def leave_circle(circle_id: str, user: CurrentUser, session: SessionDep) -> LeaveResponse:
    circles.leave(session, circle_id, user.id)
    return LeaveResponse()


@router.post("/circles/{circle_id}/optin", status_code=204)
def opt_in(
    circle_id: str, payload: OptInRequest, user: CurrentUser, session: SessionDep
) -> Response:
    circles.set_opt_in(session, circle_id, user.id, payload.voice)
    return Response(status_code=204)


@router.post("/circles/{circle_id}/continuation", status_code=204)
def circle_continuation(
    circle_id: str, payload: ContinuationRequest, user: CurrentUser, session: SessionDep
) -> Response:
    circles.continuation(session, circle_id, user.id, payload.continue_circle)
    return Response(status_code=204)
