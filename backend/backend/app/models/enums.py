from enum import StrEnum


class Goal(StrEnum):
    FRIENDS = "friends"
    HOBBIES = "hobbies"
    STUDY = "study"
    BUILD = "build"


class InitiatorStyle(StrEnum):
    START = "start"
    JOIN = "join"
    WATCH = "watch"


class ModerationStatus(StrEnum):
    CLEAN = "clean"
    FLAGGED = "flagged"
    REMOVED = "removed"


class CohortStatus(StrEnum):
    FORMING = "forming"
    ACTIVE = "active"
    CLOSED = "closed"


class CircleStatus(StrEnum):
    FORMING = "forming"
    ACTIVE = "active"
    CLOSED = "closed"


class MembershipStatus(StrEnum):
    PROVISIONAL = "provisional"
    ACTIVE = "active"
    LEFT = "left"


class SenderType(StrEnum):
    USER = "user"
    AI = "ai"
    SYSTEM = "system"


class ProjectStatus(StrEnum):
    OPEN = "open"
    FORMING = "forming"
    CLOSED = "closed"


class ReportStatus(StrEnum):
    OPEN = "open"
    RESOLVED = "resolved"
    DISMISSED = "dismissed"
