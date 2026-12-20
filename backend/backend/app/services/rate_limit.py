from __future__ import annotations

from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status

_requests: dict[str, deque[datetime]] = defaultdict(deque)


def check(key: str, *, limit: int = 5, window: timedelta = timedelta(minutes=1)) -> None:
    now = datetime.now(UTC)
    history = _requests[key]
    while history and history[0] <= now - window:
        history.popleft()
    if len(history) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many requests"
        )
    history.append(now)
