from __future__ import annotations

from collections import defaultdict
from typing import Protocol

from fastapi import WebSocket


class RoomHub(Protocol):
    async def connect(self, circle_id: str, socket: WebSocket) -> None: ...
    def disconnect(self, circle_id: str, socket: WebSocket) -> None: ...
    async def broadcast(self, circle_id: str, event: dict[str, object]) -> None: ...


class ConnectionHub:
    """Local room hub. A Redis implementation can replace this through RoomHub."""

    def __init__(self) -> None:
        self.rooms: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, circle_id: str, socket: WebSocket) -> None:
        await socket.accept()
        self.rooms[circle_id].add(socket)

    def disconnect(self, circle_id: str, socket: WebSocket) -> None:
        self.rooms[circle_id].discard(socket)

    async def broadcast(self, circle_id: str, event: dict[str, object]) -> None:
        for socket in list(self.rooms[circle_id]):
            await socket.send_json(event)


hub: RoomHub = ConnectionHub()
