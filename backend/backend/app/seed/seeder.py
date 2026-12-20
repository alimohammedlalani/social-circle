from __future__ import annotations

import random
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta
from typing import cast
from uuid import NAMESPACE_URL, uuid5

from sqlmodel import Session, select

from app.config import get_settings
from app.db import engine
from app.models import (
    Activity,
    ActivityTurn,
    Circle,
    CircleState,
    Cohort,
    CohortEntry,
    Community,
    CommunityMember,
    FacilitatorEvent,
    Membership,
    Message,
    Profile,
    ProjectPost,
    Reply,
    Report,
    Thread,
    User,
)
from app.services.auth import hash_password

SEED = 404
BASE_TIME = datetime(2026, 12, 14, 12, 0, tzinfo=UTC)
SEED_NAMESPACE = uuid5(NAMESPACE_URL, "https://stcircles.example/demo-seed-404")

TOP_SIX_CHIPS = (
    "film photography",
    "startups",
    "chess",
    "poetry",
    "coding",
    "indie music",
)

INTEREST_TAXONOMY = (
    "film photography",
    "startups",
    "chess",
    "poetry",
    "coding",
    "indie music",
    "board games",
    "design",
    "creative writing",
    "data",
    "music production",
    "hackathons",
    "football",
    "badminton",
    "Telugu cinema",
    "Urdu literature",
)

COLLEGES = (
    "MJCET",
    "CBIT",
    "VNR VJIET",
    "Osmania University",
    "JNTUH",
    "IIIT Hyderabad",
)

# 30 demo members: indices 0..29 (including personas Meera, Imran, Sneha at 0, 1, 2)
DEMO_NAMES = (
    "Meera Joshi",
    "Imran Khan",
    "Sneha Reddy",
    "Aarav Mehta",
    "Diya Nair",
    "Kabir Verma",
    "Aditi Rao",
    "Ayesha Khan",
    "Bhargav Reddy",
    "Charan Kumar",
    "Esha Sharma",
    "Farhan Ali",
    "Gayatri Iyer",
    "Harsha Vardhan",
    "Ishita Sen",
    "Javed Siddiqui",
    "Kavya Reddy",
    "Lakshmi Priya",
    "Manav Gupta",
    "Nandini Das",
    "Omar Farooq",
    "Pallavi Rao",
    "Qasim Khan",
    "Rhea Kapoor",
    "Sai Teja",
    "Tanvi Shah",
    "Uday Varma",
    "Vaishnavi Reddy",
    "Waseem Akhtar",
    "Zoya Ahmed",
)

AVAILABILITY = ("Sat evening", "Weekday evening", "Fri evening", "Sun morning")


def stable_id(label: str) -> str:
    return str(uuid5(SEED_NAMESPACE, label))


def seed_database(session: Session) -> dict[str, int]:
    """Insert the deterministic demo dataset once and return table counts."""
    if session.exec(select(User).where(User.is_demo)).first() is None:
        _seed_users(session)
        session.flush()
        _seed_communities(session)
        session.flush()
        _seed_discussions(session)
        session.flush()
        _seed_projects_and_cohorts(session)
        session.flush()
        _seed_circle_a(session)
        _seed_circle_b(session)
        _seed_reports(session)
        session.commit()
    return seeded_counts(session)


def seeded_counts(session: Session) -> dict[str, int]:
    tables: dict[str, type[object]] = {
        "users": User,
        "profiles": Profile,
        "communities": Community,
        "threads": Thread,
        "replies": Reply,
        "project_posts": ProjectPost,
        "cohorts": Cohort,
        "circles": Circle,
        "messages": Message,
        "activities": Activity,
        "reports": Report,
    }
    return {name: len(session.exec(select(model)).all()) for name, model in tables.items()}


def _demo_password_hash() -> str | None:
    pw = get_settings().demo_persona_password
    return hash_password(pw) if pw else None


def _seed_users(session: Session) -> None:
    rng = random.Random(SEED)
    languages = ("English", "English", "English", "Hindi", "Telugu")
    year_bands = ("first_year", "second_year", "third_year", "final_year", "postgraduate")
    goals = ("friends", "hobbies", "study", "build")
    styles = ("start", "join", "watch")
    pw_hash = _demo_password_hash()

    # Persona overrides for indices 0, 1, 2 and forming cohort members at 3, 4, 5
    special: dict[int, dict[str, object]] = {
        0: {
            "email": "meera@demo.stcircles.app",
            "college": "CBIT",
            "year_band": "second_year",
            "language": "English",
            "goal": "friends",
            "availability": ["Sat evening", "Weekday evening"],
            "interests": ["film photography", "indie music"],
            "style": "start",
            "pw": pw_hash,
        },
        1: {
            "email": "imran@demo.stcircles.app",
            "college": "MJCET",
            "year_band": "second_year",
            "language": "English",
            "goal": "friends",
            "availability": ["Sat evening", "Weekday evening"],
            "interests": ["film photography", "poetry"],
            "style": "join",
            "pw": pw_hash,
        },
        2: {
            "email": "sneha@demo.stcircles.app",
            "college": "IIIT Hyderabad",
            "year_band": "third_year",
            "language": "English",
            "goal": "hobbies",
            "availability": ["Weekday evening", "Sat evening"],
            "interests": ["coding", "startups"],
            "style": "join",
            "pw": pw_hash,
        },
        # Forming cohort 3 members: each top-6 chip is held by at least 2 of them
        3: {
            "college": "MJCET",
            "year_band": "second_year",
            "language": "English",
            "goal": "friends",
            "availability": ["Sat evening", "Weekday evening"],
            "interests": ["film photography", "startups", "chess", "poetry"],
            "style": "start",
        },
        4: {
            "college": "CBIT",
            "year_band": "second_year",
            "language": "English",
            "goal": "friends",
            "availability": ["Sat evening", "Weekday evening"],
            "interests": ["film photography", "startups", "coding", "indie music"],
            "style": "join",
        },
        5: {
            "college": "VNR VJIET",
            "year_band": "second_year",
            "language": "English",
            "goal": "hobbies",
            "availability": ["Sat evening", "Weekday evening"],
            "interests": ["film photography", "chess", "poetry", "coding", "indie music"],
            "style": "watch",
        },
    }

    profiles: list[Profile] = []
    for index, name in enumerate(DEMO_NAMES):
        user_id = stable_id(f"student:{index}")
        spec = special.get(index)
        unmatchable = index >= 27
        email = (
            str(spec["email"])
            if spec and "email" in spec
            else f"student{index}@demo.stcircles.test"
        )
        college = str(spec["college"]) if spec else COLLEGES[index % len(COLLEGES)]
        year_band = str(spec["year_band"]) if spec else year_bands[index % len(year_bands)]
        language = (
            str(spec["language"])
            if spec
            else ("Urdu" if unmatchable else languages[index % len(languages)])
        )
        goal = str(spec["goal"]) if spec else goals[index % len(goals)]
        availability = (
            list(cast(list[str], spec["availability"]))
            if spec
            else (["Mon 9am"] if unmatchable else rng.sample(AVAILABILITY, k=2))
        )
        interests = (
            list(cast(list[str], spec["interests"]))
            if spec
            else rng.sample(INTEREST_TAXONOMY, k=1 + (index % 3))
        )
        style = str(spec["style"]) if spec else styles[index % len(styles)]
        user_pw = spec.get("pw") if spec else None

        session.add(
            User(
                id=user_id,
                email=email,
                display_name=name,
                college=college,
                year_band=year_band,
                language=language,
                password_hash=str(user_pw) if user_pw else None,
                verified=True,
                is_demo=True,
                created_at=BASE_TIME + timedelta(minutes=index),
            )
        )
        profiles.append(
            Profile(
                user_id=user_id,
                interests=interests,
                adjacent_interests=rng.sample(INTEREST_TAXONOMY, k=2),
                goal=goal,
                availability=availability,
                initiator_style=style,
                shared_fields=["college", "year_band", "language", "interests"],
            )
        )

    # 3 blank-profile accounts for live teammates to onboard and join the forming cohort
    for idx in range(1, 4):
        uid = stable_id(f"team:{idx}")
        session.add(
            User(
                id=uid,
                email=f"team{idx}@demo.stcircles.app",
                display_name=f"Teammate {idx}",
                college="IIIT Hyderabad",
                year_band="",
                language="",
                password_hash=pw_hash,
                verified=True,
                is_demo=False,
                created_at=BASE_TIME,
            )
        )
        profiles.append(
            Profile(
                user_id=uid,
                interests=[],
                adjacent_interests=[],
                goal="",
                availability=[],
                initiator_style="",
                shared_fields=[],
            )
        )

    session.flush()
    session.add_all(profiles)


def _seed_communities(session: Session) -> None:
    communities = (
        (
            "photography",
            "Photography",
            "Walks, film rolls, and framing campus life.",
            ["film photography", "street photography"],
        ),
        (
            "coding",
            "Coding & Startups",
            "Side projects, hackathons, and honest feedback.",
            ["coding", "startups", "hackathons"],
        ),
        (
            "music",
            "Music",
            "Listening, jamming, and sharing tracks.",
            ["indie music", "music production"],
        ),
        (
            "sports",
            "Football & Sports",
            "Evening turfs, badminton courts, and casual games.",
            ["football", "badminton"],
        ),
        (
            "movies",
            "Movies & Series",
            "Weekend watches, regional cinema, and reviews.",
            ["Telugu cinema", "storytelling"],
        ),
        (
            "study",
            "Study Together",
            "Quiet co-study, notes, and exam prep.",
            ["data", "study"],
        ),
    )
    student_ids = [stable_id(f"student:{index}") for index in range(len(DEMO_NAMES))]
    for index, (slug, name, description, tags) in enumerate(communities):
        community_id = stable_id(f"community:{slug}")
        session.add(
            Community(
                id=community_id,
                name=name,
                description=description,
                interest_tags=tags,
                created_by=student_ids[index],
                is_demo=True,
            )
        )
        for member_id in student_ids[index::6][:6]:
            session.add(CommunityMember(community_id=community_id, user_id=member_id))


def _seed_discussions(session: Session) -> None:
    slugs = ("photography", "coding", "music", "sports", "movies", "study")
    community_ids = [stable_id(f"community:{slug}") for slug in slugs]
    student_ids = [stable_id(f"student:{index}") for index in range(len(DEMO_NAMES))]

    new_here_replies = (
        "Hey! Glad to be here — just getting started this semester.",
        "Hello everyone! Always happy to chat over chai or a quick thread.",
        "Hi! Looking forward to meeting people across colleges.",
        "Welcome in! Drop a line whenever you feel like it.",
    )
    for index, community_id in enumerate(community_ids):
        thread_id = stable_id(f"thread:new:{index}")
        session.add(
            Thread(
                id=thread_id,
                community_id=community_id,
                author_id=student_ids[index],
                title="New here?",
                body="Introduce yourself with one thing you are curious about this week.",
                pinned=True,
                kind="new_here",
                created_at=BASE_TIME + timedelta(hours=index),
            )
        )
        session.flush()
        for r_idx, reply_text in enumerate(new_here_replies):
            session.add(
                Reply(
                    id=stable_id(f"reply:new:{index}:{r_idx}"),
                    thread_id=thread_id,
                    author_id=student_ids[(index + r_idx + 6) % len(student_ids)],
                    body=reply_text,
                    created_at=BASE_TIME + timedelta(hours=index, minutes=r_idx + 1),
                )
            )

    topics = (
        (0, "Best budget film camera for a beginner?"),
        (1, "Looking for feedback on a campus room finder"),
        (2, "Anyone up for an acoustic jam on Sunday?"),
        (3, "5-a-side football near Gachibowli this weekend?"),
        (4, "One underrated Telugu or indie film you rewatched"),
        (5, "Quiet co-study session on Saturday morning?"),
    )
    for index, (community_index, title) in enumerate(topics):
        thread_id = stable_id(f"thread:topic:{index}")
        session.add(
            Thread(
                id=thread_id,
                community_id=community_ids[community_index],
                author_id=student_ids[index + 6],
                title=title,
                body="Share a thought, a question, or an invitation. Keep it easy to join.",
                created_at=BASE_TIME + timedelta(days=1, hours=index),
            )
        )
        session.flush()
        for reply_index in range(2):
            session.add(
                Reply(
                    id=stable_id(f"reply:topic:{index}:{reply_index}"),
                    thread_id=thread_id,
                    author_id=student_ids[index + 13 + reply_index],
                    body=(
                        "I would be up for this."
                        if reply_index == 0
                        else "Nice prompt — happy to share notes."
                    ),
                    created_at=BASE_TIME + timedelta(days=1, hours=index, minutes=reply_index + 1),
                )
            )


def _seed_projects_and_cohorts(session: Session) -> None:
    session.add(
        ProjectPost(
            id=stable_id("project:accessibility"),
            community_id=stable_id("community:coding"),
            author_id=stable_id("student:3"),
            title="Campus accessibility map",
            looking_for=["coding", "design"],
            status="open",
            created_at=BASE_TIME + timedelta(days=2),
        )
    )
    cohort_id = stable_id("cohort:forming-demo")
    session.add(
        Cohort(
            id=cohort_id,
            start_at=datetime(2026, 12, 26, 19, 0, tzinfo=UTC),
            status="forming",
            target_size=6,
        )
    )
    session.flush()
    for idx in (3, 4, 5):
        session.add(
            CohortEntry(
                cohort_id=cohort_id,
                user_id=stable_id(f"student:{idx}"),
                status="waiting",
            )
        )


def _seed_circle_a(session: Session) -> None:
    """Circle A 'Week 1': 6 members, level 3, AI welcome+icebreaker, 9 msgs, active intro_round."""
    cohort_id = stable_id("cohort:circle-a")
    circle_id = stable_id("circle:a-week1")
    member_indices = (0, 1, 6, 7, 8, 9)
    session.add(Cohort(id=cohort_id, start_at=BASE_TIME, status="active", target_size=6))
    session.flush()
    session.add(
        Circle(
            id=circle_id,
            cohort_id=cohort_id,
            name="Circle A · Week 1",
            language="English",
            shared_interests=["film photography", "indie music"],
            brief_text=(
                "You share interests in film photography and indie music, "
                "with overlapping Saturday evening availability."
            ),
            status="active",
            start_at=BASE_TIME,
        )
    )
    session.flush()
    session.add(
        CircleState(
            circle_id=circle_id,
            stage=1,
            week=0,
            facilitation_level=3,
            clock_offset_seconds=0,
        )
    )
    for idx in member_indices:
        session.add(
            Membership(
                circle_id=circle_id,
                user_id=stable_id(f"student:{idx}"),
                consent_fields=["college", "year_band", "language", "interests"],
            )
        )
    session.flush()

    m1 = Message(
        circle_id=circle_id,
        sender_type="ai",
        content=(
            "Welcome to Circle A. I am an AI facilitator here for the first few weeks "
            "to help you get started."
        ),
    )
    m2 = Message(
        circle_id=circle_id,
        sender_type="ai",
        content="Icebreaker: what is one small creative thing you enjoyed this month?",
    )
    session.add_all([m1, m2])
    session.flush()

    chat_lines = (
        (0, "Hey everyone! Excited to be in this Circle.", None),
        (1, "Hi Meera! Same here, glad we all have Saturday evenings free.", 0),
        (2, "Hello! I just picked up an old film camera from my uncle.", None),
        (3, "Oh nice, which model is it?", 2),
        (2, "A Pentax K1000 — still figuring out the light meter.", 3),
        (4, "Happy to help if you want to test a roll around campus.", None),
        (5, "Count me in for a photo walk sometime!", None),
        (0, "That sounds super fun and low-pressure.", 6),
        (1, "Agreed — let us do the intro round too.", None),
    )
    created_msgs: list[Message] = []
    for idx_in_circle, content, parent_offset in chat_lines:
        parent_id = created_msgs[parent_offset].id if parent_offset is not None else None
        msg = Message(
            circle_id=circle_id,
            sender_type="user",
            sender_id=stable_id(f"student:{member_indices[idx_in_circle]}"),
            parent_id=parent_id,
            content=content,
        )
        session.add(msg)
        session.flush()
        created_msgs.append(msg)

    act_id = stable_id("activity:circle-a-intro")
    session.add(
        Activity(
            id=act_id,
            circle_id=circle_id,
            type="intro_round",
            title="A small introduction",
            prompt="Share one small thing you are curious about this month.",
            scheduled_at=BASE_TIME,
            status="active",
            initiated_by="ai",
        )
    )
    session.flush()
    for order, m_idx in enumerate(member_indices):
        resp = (
            "Learning how to meter natural light on 35mm film."
            if order == 0
            else "Writing short four-line poems on bus rides."
            if order == 1
            else None
        )
        session.add(
            ActivityTurn(
                activity_id=act_id,
                user_id=stable_id(f"student:{m_idx}"),
                order_no=order,
                response=resp,
            )
        )


def _seed_circle_b(session: Session) -> None:
    """Circle B 'Week 3': 5 members, level 1, 26 msgs, 2 completed + 1 member-led activity."""
    cohort_id = stable_id("cohort:circle-b")
    circle_id = stable_id("circle:b-week3")
    member_indices = (2, 10, 11, 12, 13)
    week3_start = BASE_TIME - timedelta(days=21)
    session.add(Cohort(id=cohort_id, start_at=week3_start, status="active", target_size=6))
    session.flush()
    session.add(
        Circle(
            id=circle_id,
            cohort_id=cohort_id,
            name="Circle B · Week 3",
            language="English",
            shared_interests=["coding", "startups"],
            brief_text=(
                "You share interests in coding and startups, "
                "with overlapping weekday evening availability."
            ),
            status="active",
            start_at=week3_start,
        )
    )
    session.flush()
    session.add(
        CircleState(
            circle_id=circle_id,
            stage=3,
            week=3,
            facilitation_level=1,
            clock_offset_seconds=0,
        )
    )
    for idx in member_indices:
        session.add(
            Membership(
                circle_id=circle_id,
                user_id=stable_id(f"student:{idx}"),
                consent_fields=["college", "year_band", "language", "interests"],
                opt_ins={"voice": idx == 2},
            )
        )
    session.flush()

    nomination_text = (
        "Sneha or Farhan, would either of you like to start a member-led round this week?"
    )
    session.add(
        FacilitatorEvent(
            circle_id=circle_id,
            event_type="starter_due",
            permitted_action="nominate_starter",
            generated_text=nomination_text,
            used_fallback=True,
            status="posted",
        )
    )
    session.add(
        Message(
            circle_id=circle_id,
            sender_type="ai",
            content=nomination_text,
        )
    )
    for i in range(26):
        sender_idx = member_indices[i % len(member_indices)]
        session.add(
            Message(
                circle_id=circle_id,
                sender_type="user",
                sender_id=stable_id(f"student:{sender_idx}"),
                content=f"Check-in #{i + 1}: making steady progress on our side project notes.",
            )
        )

    for c_idx in range(2):
        act_id = stable_id(f"activity:circle-b-done-{c_idx}")
        session.add(
            Activity(
                id=act_id,
                circle_id=circle_id,
                type="intro_round" if c_idx == 0 else "interest_question",
                title=f"Completed round {c_idx + 1}",
                prompt="Share one small win from this week.",
                scheduled_at=week3_start + timedelta(days=c_idx * 7),
                status="completed",
                initiated_by="ai",
            )
        )
        session.flush()
        for order, m_idx in enumerate(member_indices):
            session.add(
                ActivityTurn(
                    activity_id=act_id,
                    user_id=stable_id(f"student:{m_idx}"),
                    order_no=order,
                    response=f"Shared update {order + 1}" if order < 3 else None,
                )
            )

    member_act_id = stable_id("activity:circle-b-member")
    session.add(
        Activity(
            id=member_act_id,
            circle_id=circle_id,
            type="interest_question",
            title="Weekend build swap",
            prompt="What tiny bug or feature are you tackling this weekend?",
            scheduled_at=BASE_TIME,
            status="active",
            initiated_by="member",
            starter_user_id=stable_id("student:2"),
        )
    )
    session.flush()
    for order, m_idx in enumerate(member_indices):
        session.add(
            ActivityTurn(
                activity_id=member_act_id,
                user_id=stable_id(f"student:{m_idx}"),
                order_no=order,
            )
        )


def _seed_reports(session: Session) -> None:
    session.add(
        Report(
            id=stable_id("report:open-spam"),
            reporter_id=stable_id("student:0"),
            target_user_id=stable_id("student:9"),
            circle_id=stable_id("circle:a-week1"),
            category="spam",
            note="Demo report: message looked like an unrelated promotional link.",
            status="open",
            triage={
                "category": "spam",
                "severity": "low",
                "rationale": "Automated suggestion: contains a promotional-looking link.",
            },
        )
    )
    session.add(
        Report(
            id=stable_id("report:resolved-offtopic"),
            reporter_id=stable_id("student:1"),
            target_user_id=stable_id("student:8"),
            circle_id=stable_id("circle:a-week1"),
            category="off-topic",
            note="Demo resolved report for audit trail.",
            status="resolved",
            outcome="Reviewed and resolved by moderator.",
        )
    )


def print_counts(counts: Iterable[tuple[str, int]]) -> None:
    print("Seeded demo data: " + ", ".join(f"{name}={count}" for name, count in counts))


def main() -> None:
    with Session(engine) as session:
        counts = seed_database(session)
    print_counts(counts.items())


if __name__ == "__main__":
    main()
