from datetime import datetime

from pydantic import BaseModel


class MessageResponse(BaseModel):
    id: int
    circle_id: str
    sender_type: str
    sender_id: str | None
    parent_id: int | None
    content: str
    created_at: datetime


class MessagePage(BaseModel):
    items: list[MessageResponse]
