from sqlmodel import Session, select

from app.models.communities import ProjectJoin, ProjectPost


def by_community(session: Session, community_id: str) -> list[ProjectPost]:
    return list(
        session.exec(
            select(ProjectPost).where(
                ProjectPost.community_id == community_id, ProjectPost.status != "closed"
            )
        ).all()
    )


def get(session: Session, project_id: str) -> ProjectPost | None:
    return session.get(ProjectPost, project_id)


def create(session: Session, project: ProjectPost) -> ProjectPost:
    session.add(project)
    session.commit()
    session.refresh(project)
    return project


def join(session: Session, project_id: str, user_id: str) -> int:
    if session.get(ProjectJoin, (project_id, user_id)) is None:
        session.add(ProjectJoin(post_id=project_id, user_id=user_id))
        session.commit()
    return len(session.exec(select(ProjectJoin).where(ProjectJoin.post_id == project_id)).all())
