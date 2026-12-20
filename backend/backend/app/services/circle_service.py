from sqlmodel import Session, select

from app.models.circles import Circle, Cohort
from app.models.communities import ProjectPost
from app.models.users import User
from app.repositories.circles import create


def form_project_circle(session: Session, project: ProjectPost, user: User) -> Circle:
    cohort = session.exec(select(Cohort).where(Cohort.status == "forming")).first()
    if cohort is None:
        cohort = Cohort(start_at=project.created_at)
        session.add(cohort)
        session.commit()
        session.refresh(cohort)
    circle = Circle(
        cohort_id=cohort.id,
        name=project.title,
        language=user.language,
        shared_interests=project.looking_for,
        match_explanation={"source": "project"},
        status="forming",
        start_at=project.created_at,
        kind="project",
    )
    return create(session, circle)
