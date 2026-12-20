from __future__ import annotations

import os
import sys
from dataclasses import dataclass

from sqlmodel import Session

from app.db import engine
from app.models.users import Profile, User
from app.repositories.users import by_email
from app.services.auth import hash_password

EMAIL_DOMAIN = "demo.stcircles.app"
SHARED_FIELDS = ["interests", "college"]


@dataclass(frozen=True)
class DemoUserSpec:
    email: str
    display_name: str
    college: str
    year_band: str
    language: str
    goal: str
    availability: tuple[str, ...]
    interests: tuple[str, ...]
    initiator_style: str
    summary: str
    is_persona: bool = False


DEMO_MEMBERS: tuple[DemoUserSpec, ...] = (
    DemoUserSpec(
        email=f"aarav@{EMAIL_DOMAIN}",
        display_name="Aarav Reddy",
        college="MJCET",
        year_band="third_year",
        language="English",
        goal="friends",
        availability=("Weekday evening", "Sat evening"),
        interests=("film photography", "startups", "chess", "coding", "indie music", "design"),
        initiator_style="start",
        summary="Likes weekend photo walks, campus startups, and casual chess.",
    ),
    DemoUserSpec(
        email=f"zoya@{EMAIL_DOMAIN}",
        display_name="Zoya Khan",
        college="CBIT",
        year_band="second_year",
        language="English",
        goal="hobbies",
        availability=("Weekday evening", "Sat evening"),
        interests=("film photography", "poetry", "indie music", "coding", "chess", "design"),
        initiator_style="join",
        summary="Enjoys indie playlists, poetry readings, and creative side projects.",
    ),
    DemoUserSpec(
        email=f"sameer@{EMAIL_DOMAIN}",
        display_name="Sameer Qureshi",
        college="Osmania University",
        year_band="third_year",
        language="English",
        goal="friends",
        availability=("Weekday evening", "Sat evening"),
        interests=("startups", "chess", "poetry", "coding", "indie music", "film photography"),
        initiator_style="start",
        summary="Always up for late-evening chess, coding chats, and live music.",
    ),
    DemoUserSpec(
        email=f"karthik@{EMAIL_DOMAIN}",
        display_name="Karthik Rao",
        college="VNR VJIET",
        year_band="third_year",
        language="English",
        goal="friends",
        availability=("Weekday evening",),
        interests=("chess", "board games"),
        initiator_style="start",
        summary="Looking for relaxed board-game and chess evenings after class.",
    ),
    DemoUserSpec(
        email=f"ananya@{EMAIL_DOMAIN}",
        display_name="Ananya Iyer",
        college="IIIT Hyderabad",
        year_band="second_year",
        language="English",
        goal="build",
        availability=("Weekday evening",),
        interests=("coding", "hackathons", "startups"),
        initiator_style="watch",
        summary="Interested in weekend hackathons and small student product builds.",
    ),
    DemoUserSpec(
        email=f"farhan@{EMAIL_DOMAIN}",
        display_name="Farhan Ali",
        college="Osmania University",
        year_band="third_year",
        language="English",
        goal="friends",
        availability=("Sat evening",),
        interests=("indie music", "film photography"),
        initiator_style="join",
        summary="Shoots 35mm film and trades indie music recommendations.",
    ),
    DemoUserSpec(
        email=f"sai@{EMAIL_DOMAIN}",
        display_name="Sai Teja",
        college="JNTUH",
        year_band="second_year",
        language="Telugu",
        goal="friends",
        availability=("Sun morning",),
        interests=("chess", "board games"),
        initiator_style="start",
        summary="Prefers Sunday morning strategy games and friendly meetups.",
    ),
    DemoUserSpec(
        email=f"priya@{EMAIL_DOMAIN}",
        display_name="Priya Nair",
        college="MJCET",
        year_band="second_year",
        language="English",
        goal="study",
        availability=("Weekday evening",),
        interests=("data", "coding"),
        initiator_style="watch",
        summary="Exploring data projects and looking for steady study peers.",
    ),
    DemoUserSpec(
        email=f"rohan@{EMAIL_DOMAIN}",
        display_name="Rohan Mehta",
        college="CBIT",
        year_band="final_year",
        language="English",
        goal="build",
        availability=("Weekday evening", "Sat evening"),
        interests=("startups", "hackathons", "design"),
        initiator_style="start",
        summary="Final-year builder who enjoys product design and rapid prototypes.",
    ),
    DemoUserSpec(
        email=f"nida@{EMAIL_DOMAIN}",
        display_name="Nida Fatima",
        college="MJCET",
        year_band="third_year",
        language="English",
        goal="hobbies",
        availability=("Sat evening",),
        interests=("film photography", "design", "creative writing"),
        initiator_style="join",
        summary="Likes zines, visual storytelling, and quiet Saturday hangouts.",
    ),
    DemoUserSpec(
        email=f"vikram@{EMAIL_DOMAIN}",
        display_name="Vikram Singh",
        college="VNR VJIET",
        year_band="first_year",
        language="Hindi",
        goal="friends",
        availability=("Weekday evening",),
        interests=("board games", "chess"),
        initiator_style="join",
        summary="First-year student keen to meet people over board games.",
    ),
    DemoUserSpec(
        email=f"lakshmi@{EMAIL_DOMAIN}",
        display_name="Lakshmi Prasanna",
        college="Osmania University",
        year_band="second_year",
        language="Telugu",
        goal="friends",
        availability=("Sat evening",),
        interests=("indie music", "poetry"),
        initiator_style="join",
        summary="Writes short poetry and loves discovering acoustic artists.",
    ),
    DemoUserSpec(
        email=f"arjun@{EMAIL_DOMAIN}",
        display_name="Arjun Das",
        college="IIIT Hyderabad",
        year_band="third_year",
        language="English",
        goal="study",
        availability=("Weekday evening",),
        interests=("coding", "data"),
        initiator_style="watch",
        summary="Enjoys structured study sessions on algorithms and data.",
    ),
    DemoUserSpec(
        email=f"mehak@{EMAIL_DOMAIN}",
        display_name="Mehak Sharma",
        college="JNTUH",
        year_band="second_year",
        language="Hindi",
        goal="hobbies",
        availability=("Sat evening",),
        interests=("film photography", "poetry"),
        initiator_style="start",
        summary="Collects vintage lenses and enjoys weekend poetry circles.",
    ),
    DemoUserSpec(
        email=f"tarun@{EMAIL_DOMAIN}",
        display_name="Tarun Kumar",
        college="MJCET",
        year_band="final_year",
        language="English",
        goal="build",
        availability=("Weekday evening",),
        interests=("startups", "coding", "hackathons"),
        initiator_style="start",
        summary="Looking for teammates to ship small campus tools.",
    ),
    DemoUserSpec(
        email=f"ishita@{EMAIL_DOMAIN}",
        display_name="Ishita Rao",
        college="CBIT",
        year_band="first_year",
        language="English",
        goal="friends",
        availability=("Sat evening",),
        interests=("film photography", "indie music"),
        initiator_style="join",
        summary="New to campus and looking for creative, low-key friends.",
    ),
    DemoUserSpec(
        email=f"divya@{EMAIL_DOMAIN}",
        display_name="Divya Menon",
        college="VNR VJIET",
        year_band="second_year",
        language="English",
        goal="hobbies",
        availability=("Sat evening",),
        interests=("design", "creative writing", "poetry"),
        initiator_style="watch",
        summary="Enjoys sketching, short fiction, and thoughtful conversations.",
    ),
    DemoUserSpec(
        email=f"harsha@{EMAIL_DOMAIN}",
        display_name="Harsha Vardhan",
        college="JNTUH",
        year_band="third_year",
        language="Telugu",
        goal="study",
        availability=("Weekday evening",),
        interests=("coding", "hackathons"),
        initiator_style="join",
        summary="Practices problem solving and enjoys collaborative coding.",
    ),
    DemoUserSpec(
        email=f"aisha@{EMAIL_DOMAIN}",
        display_name="Aisha Siddiqui",
        college="MJCET",
        year_band="second_year",
        language="English",
        goal="friends",
        availability=("Sat evening",),
        interests=("indie music", "music production"),
        initiator_style="join",
        summary="Produces bedroom beats and loves swapping indie tracks.",
    ),
    DemoUserSpec(
        email=f"naveen@{EMAIL_DOMAIN}",
        display_name="Naveen Goud",
        college="CBIT",
        year_band="third_year",
        language="English",
        goal="friends",
        availability=("Weekday evening",),
        interests=("chess", "film photography"),
        initiator_style="start",
        summary="Always carries a camera and never turns down a chess match.",
    ),
    DemoUserSpec(
        email=f"riya@{EMAIL_DOMAIN}",
        display_name="Riya Kapoor",
        college="IIIT Hyderabad",
        year_band="first_year",
        language="English",
        goal="hobbies",
        availability=("Sat evening",),
        interests=("film photography", "board games"),
        initiator_style="join",
        summary="Exploring campus clubs, photo walks, and tabletop games.",
    ),
    DemoUserSpec(
        email=f"omar@{EMAIL_DOMAIN}",
        display_name="Omar Sheikh",
        college="Osmania University",
        year_band="second_year",
        language="English",
        goal="friends",
        availability=("Sat evening",),
        interests=("indie music", "chess"),
        initiator_style="watch",
        summary="Quiet listener who enjoys live gigs and evening chess.",
    ),
    DemoUserSpec(
        email=f"bhavana@{EMAIL_DOMAIN}",
        display_name="Bhavana Reddy",
        college="VNR VJIET",
        year_band="final_year",
        language="English",
        goal="build",
        availability=("Weekday evening",),
        interests=("design", "startups", "data"),
        initiator_style="start",
        summary="Enjoys turning data ideas into clean, human-friendly interfaces.",
    ),
    DemoUserSpec(
        email=f"kiran@{EMAIL_DOMAIN}",
        display_name="Kiran Babu",
        college="JNTUH",
        year_band="first_year",
        language="English",
        goal="friends",
        availability=("Sat evening",),
        interests=("board games", "creative writing"),
        initiator_style="join",
        summary="First-year writer looking for friendly weekend game nights.",
    ),
)

PERSONAS: tuple[DemoUserSpec, ...] = (
    DemoUserSpec(
        email=f"meera@{EMAIL_DOMAIN}",
        display_name="Meera Joshi",
        college="MJCET",
        year_band="third_year",
        language="English",
        goal="friends",
        availability=("Weekday evening", "Sat evening"),
        interests=("film photography", "indie music"),
        initiator_style="join",
        summary="Enjoys analog photography and discovering local indie bands.",
        is_persona=True,
    ),
    DemoUserSpec(
        email=f"imran@{EMAIL_DOMAIN}",
        display_name="Imran Sheikh",
        college="CBIT",
        year_band="third_year",
        language="English",
        goal="friends",
        availability=("Weekday evening", "Sat evening"),
        interests=("indie music", "chess"),
        initiator_style="start",
        summary="Always happy to kick off a conversation or a quick game of chess.",
        is_persona=True,
    ),
    DemoUserSpec(
        email=f"sneha@{EMAIL_DOMAIN}",
        display_name="Sneha Patil",
        college="VNR VJIET",
        year_band="second_year",
        language="English",
        goal="hobbies",
        availability=("Sat evening",),
        interests=("design", "creative writing"),
        initiator_style="join",
        summary="Likes sketching UI ideas and sharing short stories on weekends.",
        is_persona=True,
    ),
)

TEAM_ACCOUNTS: tuple[tuple[str, str], ...] = (
    (f"team1@{EMAIL_DOMAIN}", "Team One"),
    (f"team2@{EMAIL_DOMAIN}", "Team Two"),
    (f"team3@{EMAIL_DOMAIN}", "Team Three"),
)


def upsert_demo_users(session: Session, persona_password: str) -> dict[str, int]:
    """Idempotently upsert all 24 demo members, 3 personas, and 3 team accounts by email."""
    pw_hash = hash_password(persona_password)
    created = 0
    updated = 0

    for spec in (*DEMO_MEMBERS, *PERSONAS):
        existing = by_email(session, spec.email)
        user_pw = pw_hash if spec.is_persona else None
        if existing is None:
            user = User(
                email=spec.email,
                display_name=spec.display_name,
                college=spec.college,
                year_band=spec.year_band,
                language=spec.language,
                password_hash=user_pw,
                verified=True,
                is_demo=True,
                is_admin=False,
            )
            session.add(user)
            session.flush()
            created += 1
        else:
            user = existing
            user.display_name = spec.display_name
            user.college = spec.college
            user.year_band = spec.year_band
            user.language = spec.language
            user.password_hash = user_pw
            user.verified = True
            user.is_demo = True
            user.is_admin = False
            session.add(user)
            updated += 1

        profile = session.get(Profile, user.id)
        if profile is None:
            session.add(
                Profile(
                    user_id=user.id,
                    interests=list(spec.interests),
                    adjacent_interests=[],
                    goal=spec.goal,
                    availability=list(spec.availability),
                    initiator_style=spec.initiator_style,
                    shared_fields=list(SHARED_FIELDS),
                    summary=spec.summary,
                )
            )
        else:
            profile.interests = list(spec.interests)
            profile.adjacent_interests = []
            profile.goal = spec.goal
            profile.availability = list(spec.availability)
            profile.initiator_style = spec.initiator_style
            profile.shared_fields = list(SHARED_FIELDS)
            profile.summary = spec.summary
            session.add(profile)

    for email, display_name in TEAM_ACCOUNTS:
        existing = by_email(session, email)
        if existing is None:
            session.add(
                User(
                    email=email,
                    display_name=display_name,
                    college="MJCET",
                    year_band="third_year",
                    language="English",
                    password_hash=pw_hash,
                    verified=True,
                    is_demo=False,
                    is_admin=False,
                )
            )
            created += 1
        else:
            existing.display_name = display_name
            existing.college = "MJCET"
            existing.year_band = "third_year"
            existing.language = "English"
            existing.password_hash = pw_hash
            existing.verified = True
            existing.is_demo = False
            existing.is_admin = False
            session.add(existing)
            updated += 1

    session.commit()
    return {"created": created, "updated": updated}


def main() -> None:
    password = os.environ.get("DEMO_PERSONA_PASSWORD", "").strip()
    if not password:
        print(
            "Error: DEMO_PERSONA_PASSWORD environment variable is required.",
            file=sys.stderr,
        )
        raise SystemExit(1)

    with Session(engine) as session:
        counts = upsert_demo_users(session, password)

    print(
        f"Demo users upserted: created={counts['created']}, updated={counts['updated']} "
        f"(24 demo members + 3 personas + 3 team accounts)."
    )
    print("Persona emails:")
    for spec in PERSONAS:
        print(f"  - {spec.email}")
    print("Team emails:")
    for email, _ in TEAM_ACCOUNTS:
        print(f"  - {email}")


if __name__ == "__main__":
    main()
