from sqlmodel import Session, select

from app.models.private import Report


def add(session: Session, report: Report) -> Report:
    session.add(report)
    session.commit()
    session.refresh(report)
    return report


def list_all(session: Session, state: str | None) -> list[Report]:
    query = select(Report)
    if state:
        query = query.where(Report.status == state)
    return list(session.exec(query).all())


def resolve(session: Session, report_id: str, state: str, outcome: str | None) -> Report | None:
    report = session.get(Report, report_id)
    if report:
        report.status = state
        report.outcome = outcome
        session.add(report)
        session.commit()
        session.refresh(report)
    return report
