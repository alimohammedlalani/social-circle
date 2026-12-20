from __future__ import annotations

from urllib.parse import urlparse

from fastapi import APIRouter, Cookie, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field

from app.config import get_settings
from app.db import get_session
from app.deps import CurrentUser, SessionDep
from app.repositories.users import by_id
from app.schemas.chat import MessagePage
from app.services import chat
from app.services.auth import decode_jwt
from app.services.connection_hub import hub
from app.services.rate_limit import check

router = APIRouter(tags=["chat"])


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=2000)
    parent_id: int | None = None
    client_msg_id: str | None = Field(default=None, max_length=100)


def _origin_allowed(websocket: WebSocket) -> bool:
    origin = websocket.headers.get("origin")
    if not origin:
        return True
    settings = get_settings()
    allowed = {o.rstrip("/").lower() for o in settings.allowed_origins if o}
    normalized = origin.rstrip("/").lower()
    if normalized in allowed:
        return True
    host = (websocket.headers.get("host") or "").lower()
    parsed = urlparse(origin)
    return bool(host and parsed.netloc.lower() == host)


@router.get("/circles/{circle_id}/messages", response_model=MessagePage)
def messages(
    circle_id: str,
    user: CurrentUser,
    session: SessionDep,
    before_id: int | None = None,
    limit: int = Query(default=50, ge=1, le=100),
) -> MessagePage:
    return MessagePage(items=chat.list_messages(session, circle_id, user.id, before_id, limit))


@router.post("/circles/{circle_id}/messages")
def create_message(
    circle_id: str, payload: MessageCreate, user: CurrentUser, session: SessionDep
) -> dict[str, object]:
    check(f"msg:{user.id}", limit=30)
    message = chat.post_message(
        session, circle_id, user.id, payload.content, payload.parent_id, payload.client_msg_id
    )
    return chat.payload(session, message)


@router.websocket("/circles/{circle_id}/ws")
async def websocket(
    circle_id: str,
    websocket: WebSocket,
    token: str | None = Query(default=None),
    after_id: int | None = Query(default=None),
    st_circles_token: str | None = Cookie(default=None),
) -> None:
    if not _origin_allowed(websocket):
        await websocket.close(code=4403)
        return
    supplied = st_circles_token or token
    if supplied is None:
        await websocket.close(code=4401)
        return
    try:
        claims = decode_jwt(supplied, get_settings().jwt_secret)
    except HTTPException:
        await websocket.close(code=4401)
        return
    try:
        with next(get_session()) as session:
            user = by_id(session, claims["sub"])
            if user is None:
                await websocket.close(code=4401)
                return
            backlog = chat.list_messages(session, circle_id, user.id, None, 100)
            if after_id is not None:
                backlog = [message for message in backlog if message.id and message.id > after_id]
            events = [chat.payload(session, message) for message in reversed(backlog)]
    except Exception:
        await websocket.close(code=4403)
        return
    await hub.connect(circle_id, websocket)
    try:
        for event in events:
            await websocket.send_json(event)
        while True:
            incoming = await websocket.receive_json()
            msg_type = incoming.get("type")
            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
            elif msg_type == "typing":
                await hub.broadcast(circle_id, {"type": "typing", "user_id": user.id})
            elif msg_type == "message":
                content = str(incoming.get("content", ""))
                if not content.strip() or len(content) > chat.MAX_MESSAGE_LENGTH:
                    await websocket.send_json(
                        {"type": "error", "message": "Message must be 1-2000 characters."}
                    )
                    continue
                try:
                    check(f"msg:{user.id}", limit=30)
                except HTTPException:
                    await websocket.send_json(
                        {"type": "error", "message": "Rate limit exceeded."}
                    )
                    continue
                with next(get_session()) as session:
                    message = chat.post_message(
                        session,
                        circle_id,
                        user.id,
                        content,
                        incoming.get("parent_id"),
                        incoming.get("client_msg_id"),
                    )
                    event = chat.payload(session, message)
                await hub.broadcast(circle_id, event)
    except WebSocketDisconnect:
        hub.disconnect(circle_id, websocket)
