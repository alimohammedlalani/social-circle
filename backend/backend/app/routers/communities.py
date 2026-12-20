from typing import Any

from fastapi import APIRouter, HTTPException, Response

from app.deps import CurrentUser, SessionDep
from app.repositories import communities, projects
from app.schemas.communities import (
    CircleResponse,
    CommunityCreate,
    CommunityResponse,
    ProjectCreate,
    ProjectResponse,
    ReplyCreate,
    ReplyResponse,
    ThanksCreate,
    ThanksResponse,
    ThreadCreate,
    ThreadResponse,
)
from app.services.circle_service import form_project_circle
from app.services.community_service import (
    auto_join,
    create_community,
    create_project,
    create_reply,
    create_thanks,
    create_thread,
    helped,
    require_member,
    suggested,
)

router = APIRouter(tags=["communities"])


def community_response(community: Any, user_id: str, session: Any) -> dict[str, Any]:
    """Attach membership state without trusting a client-supplied user id."""
    return {
        "id": community.id,
        "name": community.name,
        "description": community.description,
        "interest_tags": community.interest_tags,
        "created_by": community.created_by,
        "is_demo": community.is_demo,
        "joined": communities.is_member(session, community.id, user_id),
    }


@router.get("/communities", response_model=list[CommunityResponse])
def list_communities(user: CurrentUser, session: SessionDep) -> list[Any]:
    return [community_response(item, user.id, session) for item in suggested(session, user.id)]


@router.post("/communities", response_model=CommunityResponse, status_code=201)
def community_create(payload: CommunityCreate, user: CurrentUser, session: SessionDep) -> Any:
    community = create_community(session, user.id, user.is_demo, payload.model_dump())
    return community_response(community, user.id, session)


@router.post("/communities/auto-join", response_model=list[CommunityResponse])
def automatic_join(user: CurrentUser, session: SessionDep) -> list[Any]:
    return auto_join(session, user.id)


@router.post("/communities/{community_id}/join", status_code=204)
def join_community(community_id: str, user: CurrentUser, session: SessionDep) -> Response:
    if communities.get(session, community_id) is None:
        raise HTTPException(status_code=404, detail="Community not found")
    communities.join(session, community_id, user.id)
    return Response(status_code=204)


@router.post("/communities/{community_id}/leave", status_code=204)
def leave_community(community_id: str, user: CurrentUser, session: SessionDep) -> Response:
    communities.leave(session, community_id, user.id)
    return Response(status_code=204)


@router.get("/communities/{community_id}/threads", response_model=list[ThreadResponse])
def list_threads(community_id: str, user: CurrentUser, session: SessionDep) -> list[Any]:
    require_member(session, community_id, user.id)
    return communities.threads(session, community_id)


@router.post("/communities/{community_id}/threads", response_model=ThreadResponse, status_code=201)
def thread_create(
    community_id: str, payload: ThreadCreate, user: CurrentUser, session: SessionDep
) -> Any:
    if payload.kind not in {"discussion", "new_here"}:
        raise HTTPException(status_code=422, detail="Invalid thread kind")
    return create_thread(session, community_id, user.id, payload.model_dump())


@router.get("/threads/{thread_id}/replies", response_model=list[ReplyResponse])
def list_replies(thread_id: str, user: CurrentUser, session: SessionDep) -> list[Any]:
    thread = communities.thread(session, thread_id)
    if thread is None:
        raise HTTPException(status_code=404, detail="Thread not found")
    require_member(session, thread.community_id, user.id)
    return communities.replies(session, thread_id)


@router.get("/threads/{thread_id}", response_model=ThreadResponse)
def get_thread(thread_id: str, user: CurrentUser, session: SessionDep) -> Any:
    thread = communities.thread(session, thread_id)
    if thread is None:
        raise HTTPException(status_code=404, detail="Thread not found")
    require_member(session, thread.community_id, user.id)
    return thread


@router.post("/threads/{thread_id}/replies", response_model=ReplyResponse, status_code=201)
def reply_create(
    thread_id: str, payload: ReplyCreate, user: CurrentUser, session: SessionDep
) -> Any:
    return create_reply(session, thread_id, user.id, payload.body)


@router.post("/replies/{reply_id}/helped", status_code=204)
def helped_reply(reply_id: str, user: CurrentUser, session: SessionDep) -> Response:
    helped(session, user.id, reply_id)
    return Response(status_code=204)


@router.post("/thanks", response_model=ThanksResponse, status_code=201)
def thanks_create(payload: ThanksCreate, user: CurrentUser, session: SessionDep) -> Any:
    return create_thanks(session, user.id, payload.model_dump())


@router.get("/me/notes", response_model=list[ThanksResponse])
def my_notes(user: CurrentUser, session: SessionDep) -> list[Any]:
    return communities.notes_for(session, user.id)


@router.get("/me/notes/sent", response_model=list[ThanksResponse])
def my_sent_notes(user: CurrentUser, session: SessionDep) -> list[Any]:
    return communities.notes_sent_by(session, user.id)


@router.get("/communities/{community_id}/projects", response_model=list[ProjectResponse])
def list_projects(community_id: str, user: CurrentUser, session: SessionDep) -> list[Any]:
    require_member(session, community_id, user.id)
    return projects.by_community(session, community_id)


@router.post(
    "/communities/{community_id}/projects", response_model=ProjectResponse, status_code=201
)
def project_create(
    community_id: str, payload: ProjectCreate, user: CurrentUser, session: SessionDep
) -> Any:
    return create_project(session, community_id, user.id, payload.model_dump())


@router.post("/projects/{project_id}/join", status_code=204)
def join_project(project_id: str, user: CurrentUser, session: SessionDep) -> Response:
    project = projects.get(session, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    require_member(session, project.community_id, user.id)
    projects.join(session, project_id, user.id)
    return Response(status_code=204)


@router.post("/projects/{project_id}/form-circle", response_model=CircleResponse, status_code=201)
def project_circle(project_id: str, user: CurrentUser, session: SessionDep) -> Any:
    project = projects.get(session, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    if projects.join(session, project_id, user.id) < 3:
        raise HTTPException(status_code=409, detail="At least three project members are required")
    return form_project_circle(session, project, user)
