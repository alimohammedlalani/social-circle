from sqlmodel import Session

import app.models  # noqa: F401
from app.db import engine
from app.models.users import User
from app.seed.seeder import print_counts, seed_database

PERSONAS = (
    "meera@demo.stcircles.app (Circle A, Week 1)",
    "imran@demo.stcircles.app (Circle A, Week 1)",
    "sneha@demo.stcircles.app (Circle B, Week 3)",
    "team1@demo.stcircles.app .. team3@demo.stcircles.app (blank profiles)",
)


def main() -> None:
    User.__table__.metadata.drop_all(engine)  # type: ignore[attr-defined]
    User.__table__.metadata.create_all(engine)  # type: ignore[attr-defined]
    with Session(engine) as session:
        counts = seed_database(session)
    print_counts(counts.items())
    print("Demo personas:")
    for persona in PERSONAS:
        print(f"  - {persona}")


if __name__ == "__main__":
    main()
