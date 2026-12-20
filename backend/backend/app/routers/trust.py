from datetime import datetime

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from app.deps import AdminUser, CurrentUser, SessionDep
from app.repositories.blocks import add as add_block
from app.repositories.blocks import remove as remove_block
from app.repositories.private.reports import list_all, resolve
from app.services.trust_service import create_report

router = APIRouter(tags=["trust"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])

VALID_CATEGORIES = frozenset({"harassment", "spam", "unsafe", "off-topic", "other"})
VALID_RESOLUTIONS = frozenset({"resolved", "dismissed"})


class ReportRequest(BaseModel):
    category: str
    note: str | None = Field(default=None, max_length=1000)
    target_user_id: str | None = None
    target_message_id: int | None = None
    circle_id: str | None = None


class ReportResponse(BaseModel):
    id: str
    reporter_id: str
    target_user_id: str | None = None
    target_message_id: int | None = None
    circle_id: str | None = None
    category: str
    note: str | None = None
    status: str
    outcome: str | None = None
    triage: dict[str, object] | None = None
    created_at: datetime
    updated_at: datetime


class BlockRequest(BaseModel):
    blocked_id: str


class ResolveRequest(BaseModel):
    status: str
    outcome: str | None = None


@router.post("/reports", status_code=202)
def report(payload: ReportRequest, user: CurrentUser, session: SessionDep) -> dict[str, str]:
    if payload.category not in VALID_CATEGORIES:
        raise HTTPException(status_code=422, detail="Invalid report category")
    if payload.target_user_id is None and payload.target_message_id is None:
        raise HTTPException(status_code=422, detail="A member or message target is required")
    create_report(session, user.id, payload.model_dump())
    return {"status": "received"}


@router.post("/blocks", status_code=204)
def block(payload: BlockRequest, user: CurrentUser, session: SessionDep) -> Response:
    try:
        add_block(session, user.id, payload.blocked_id)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return Response(status_code=204)


@router.delete("/blocks/{blocked_id}", status_code=204)
def unblock(blocked_id: str, user: CurrentUser, session: SessionDep) -> Response:
    remove_block(session, user.id, blocked_id)
    return Response(status_code=204)


@admin_router.get("/reports", response_model=list[ReportResponse])
def reports(
    _: AdminUser, session: SessionDep, status_filter: str | None = None
) -> list[ReportResponse]:
    rows = list_all(session, status_filter)
    return [ReportResponse.model_validate(row, from_attributes=True) for row in rows]


@admin_router.patch("/reports/{report_id}", response_model=ReportResponse)
def resolve_report(
    report_id: str, payload: ResolveRequest, _: AdminUser, session: SessionDep
) -> ReportResponse:
    if payload.status not in VALID_RESOLUTIONS:
        raise HTTPException(status_code=422, detail="Invalid resolution")
    updated = resolve(session, report_id, payload.status, payload.outcome)
    if updated is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return ReportResponse.model_validate(updated, from_attributes=True)
