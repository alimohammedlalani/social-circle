from __future__ import annotations

import itertools
import sys

from sqlmodel import Session, select

from app.db import engine
from app.models.circles import Cohort, CohortEntry
from app.models.communities import CommunityMember
from app.models.users import Profile, User
from app.repositories import communities as communities_repo
from app.repositories.users import by_email
from app.services.circles import enqueue_forming
from app.services.community_service import auto_join, create_community, create_reply, create_thread
from app.services.matching import (
    Candidate,
    _group_specific_interests,
    _year_distance,
    build_groups,
    eligible,
)

EMAIL_DOMAIN = "demo.stcircles.app"
WAITING_EMAILS = (
    f"aarav@{EMAIL_DOMAIN}",
    f"zoya@{EMAIL_DOMAIN}",
    f"sameer@{EMAIL_DOMAIN}",
)
TOP_SIX_CHIPS = (
    "film photography",
    "startups",
    "chess",
    "poetry",
    "coding",
    "indie music",
)

DEFAULT_COMMUNITIES = (
    (
        "Photography",
        "Walks, film rolls, and framing campus life.",
        ["film photography", "street photography"],
    ),
    (
        "Coding & Startups",
        "Side projects, hackathons, and honest feedback.",
        ["coding", "startups", "hackathons"],
    ),
    (
        "Music",
        "Listening, jamming, and sharing tracks.",
        ["indie music", "music production"],
    ),
    (
        "Football & Sports",
        "Evening turfs, badminton courts, and casual games.",
        ["football", "badminton", "board games", "chess"],
    ),
    (
        "Movies & Series",
        "Weekend watches, regional cinema, and reviews.",
        ["creative writing", "poetry", "design"],
    ),
    (
        "Study Together",
        "Quiet co-study, notes, and exam prep.",
        ["data", "study", "coding"],
    ),
)

NEW_HERE_REPLIES = (
    "Hey! Glad to be here — just getting started this semester.",
    "Hello everyone! Always happy to chat over chai or a quick thread.",
    "Hi! Looking forward to meeting people across colleges.",
)

DISCUSSION_REPLIES = (
    "Count me in — happy to share notes or join this weekend.",
    "Sounds great, let us keep this thread going.",
)


def _ensure_communities_and_memberships(session: Session) -> dict[str, int]:
    demo_users = list(session.exec(select(User).where(User.is_demo)).all())
    if not demo_users:
        raise RuntimeError("No demo users found. Run `python -m app.seed.demo_users` first.")

    visible = communities_repo.list_visible(session)
    if not visible:
        for idx, (name, description, tags) in enumerate(DEFAULT_COMMUNITIES):
            creator = demo_users[idx % len(demo_users)]
            create_community(
                session,
                creator.id,
                True,
                {"name": name, "description": description, "interest_tags": tags},
            )
        visible = communities_repo.list_visible(session)

    # 1. Join every demo user (not team accounts) to their 1-2 best matching communities.
    for user in demo_users:
        auto_join(session, user.id)

    # Ensure every community has at least 3 members, a pinned 'New here?' thread (3 replies),
    # and at least 1 normal discussion thread (2 replies) without duplicating existing threads.
    new_here_created = 0
    discussion_created = 0
    for comm_idx, community in enumerate(visible):
        members = list(
            session.exec(
                select(CommunityMember).where(CommunityMember.community_id == community.id)
            ).all()
        )
        member_ids = [m.user_id for m in members]
        offset = 0
        while len(member_ids) < 3 and offset < len(demo_users):
            candidate = demo_users[(comm_idx * 3 + offset) % len(demo_users)]
            if candidate.id not in member_ids:
                communities_repo.join(session, community.id, candidate.id)
                member_ids.append(candidate.id)
            offset += 1

        threads = communities_repo.threads(session, community.id)
        has_new_here = any(
            t.kind == "new_here" or (t.pinned and "new here" in t.title.lower())
            for t in threads
        )
        if not has_new_here:
            author_id = member_ids[0]
            nh_thread = create_thread(
                session,
                community.id,
                author_id,
                {
                    "title": f"New here? Say hello in {community.name}",
                    "body": (
                        "Drop a quick hello, what brought you here, "
                        "or something you are exploring."
                    ),
                    "pinned": True,
                    "kind": "new_here",
                },
            )
            for r_idx, body in enumerate(NEW_HERE_REPLIES):
                replier_id = member_ids[(r_idx + 1) % len(member_ids)]
                create_reply(session, nh_thread.id, replier_id, body)
            new_here_created += 1

        has_discussion = any(t.kind == "discussion" for t in threads)
        if not has_discussion:
            author_id = member_ids[1 % len(member_ids)]
            disc_thread = create_thread(
                session,
                community.id,
                author_id,
                {
                    "title": f"Weekend plans & ideas in {community.name}",
                    "body": "Share a small prompt, resource, or meetup idea for this week.",
                    "pinned": False,
                    "kind": "discussion",
                },
            )
            for r_idx, body in enumerate(DISCUSSION_REPLIES):
                replier_id = member_ids[(r_idx + 2) % len(member_ids)]
                create_reply(session, disc_thread.id, replier_id, body)
            discussion_created += 1

    return {
        "communities": len(visible),
        "new_here_created": new_here_created,
        "discussion_created": discussion_created,
    }


def _ensure_forming_cohort(session: Session) -> list[str]:
    forming_cohorts = list(session.exec(select(Cohort).where(Cohort.status == "forming")).all())
    if len(forming_cohorts) > 1:
        primary = forming_cohorts[0]
        for extra in forming_cohorts[1:]:
            extra_entries = list(
                session.exec(select(CohortEntry).where(CohortEntry.cohort_id == extra.id)).all()
            )
            for entry in extra_entries:
                user = session.get(User, entry.user_id)
                if (
                    user is not None
                    and not user.is_demo
                    and session.get(CohortEntry, (primary.id, entry.user_id)) is None
                ):
                    session.add(
                        CohortEntry(
                            cohort_id=primary.id,
                            user_id=entry.user_id,
                            status=entry.status,
                        )
                    )
                session.delete(entry)
            extra.status = "archived"
            session.add(extra)
        session.commit()

    waiting_users: list[User] = []
    for email in WAITING_EMAILS:
        user = by_email(session, email)
        if user is None:
            raise RuntimeError(f"Required waiting user {email} not found. Run demo_users.py first.")
        waiting_users.append(user)
        enqueue_forming(session, user.id)

    cohort = session.exec(select(Cohort).where(Cohort.status == "forming")).first()
    if cohort is None:
        raise RuntimeError("Forming cohort was not created")
    if cohort.target_size != 6:
        cohort.target_size = 6
        session.add(cohort)

    waiting_ids = {u.id for u in waiting_users}
    entries = list(
        session.exec(
            select(CohortEntry).where(
                CohortEntry.cohort_id == cohort.id,
                CohortEntry.status == "waiting",
            )
        ).all()
    )
    for entry in entries:
        user = session.get(User, entry.user_id)
        if user is not None and user.is_demo and user.id not in waiting_ids:
            session.delete(entry)
    session.commit()

    final_entries = list(
        session.exec(
            select(CohortEntry).where(
                CohortEntry.cohort_id == cohort.id,
                CohortEntry.status == "waiting",
            )
        ).all()
    )
    return [e.user_id for e in final_entries]


def _to_candidate(session: Session, user_id: str) -> Candidate:
    user = session.get(User, user_id)
    profile = session.get(Profile, user_id)
    if user is None or profile is None:
        raise RuntimeError(f"Missing user or profile for {user_id}")
    return Candidate(
        user_id=user.id,
        college=user.college,
        year_band=user.year_band,
        language=user.language,
        goal=profile.goal,
        availability=frozenset(profile.availability),
        interests=frozenset(profile.interests),
        adjacent_interests=frozenset(profile.adjacent_interests),
        initiator_style=profile.initiator_style,
    )


def _diagnose_failure(waiting: list[Candidate], judge: Candidate) -> str:
    reasons: list[str] = []
    eligible_peers = [w for w in waiting if eligible(judge, w)]
    if not eligible_peers:
        if all(_year_distance(judge.year_band, w.year_band) > 1 for w in waiting):
            reasons.append("year_band distance > 1 from all waiting members")
        elif all(not (judge.availability & w.availability) for w in waiting):
            reasons.append("no availability overlap")
        else:
            reasons.append("failed eligible() pair filter")
    group = tuple([*waiting, judge])
    if not _group_specific_interests(group):
        reasons.append("no interest shared by >= 3 members")
    elif len(eligible_peers) == 1:
        peer = eligible_peers[0]
        if not (judge.interests & peer.interests):
            reasons.append(
                "_valid_group(partial=True): only eligible peer lacks judge's interest, "
                "so 3-member group has no >=3 shared interest"
            )
    return "; ".join(reasons) if reasons else "not grouped by build_groups()"


def run_proof(session: Session, waiting_ids: list[str]) -> None:
    waiting = [_to_candidate(session, uid) for uid in waiting_ids]
    interest_sets: list[tuple[str, ...]] = [(chip,) for chip in TOP_SIX_CHIPS] + list(
        itertools.combinations(TOP_SIX_CHIPS, 2)
    )
    goals = ("friends", "hobbies")
    slots = ("Weekday evening", "Sat evening")
    year_bands = ("first_year", "second_year", "third_year", "final_year")

    total = 0
    passed = 0
    failures: list[tuple[str, str]] = []

    print("\n=== MATCHING PROOF TABLE ===")
    print(f"{'Interests':<38} | {'Goal':<7} | {'Slot':<15} | {'Year Band':<11} | Result")
    print("-" * 92)

    for interests, goal, slot, year_band in itertools.product(
        interest_sets, goals, slots, year_bands
    ):
        total += 1
        judge = Candidate(
            user_id="judge-sim",
            college="Test College",
            year_band=year_band,
            language="English",
            goal=goal,
            availability=frozenset({slot}),
            interests=frozenset(interests),
            adjacent_interests=frozenset(),
            initiator_style="",
        )
        result = build_groups([*waiting, judge], target=6, min=4, seed=404)
        grouped = (
            len(result.groups) == 1
            and len(result.groups[0].members) == 4
            and not result.groups[0].provisional
            and any(m.user_id == judge.user_id for m in result.groups[0].members)
        )
        label = ", ".join(interests)
        if grouped:
            passed += 1
            status_str = "PASS (Circle of 4)"
        else:
            reason = _diagnose_failure(waiting, judge)
            status_str = f"FAIL ({reason})"
            failures.append((f"{label} | {goal} | {slot} | {year_band}", reason))
        print(f"{label:<38} | {goal:<7} | {slot:<15} | {year_band:<11} | {status_str}")

    print("-" * 92)
    print(f"Summary: {passed} of {total} combinations form a Circle of 4.")
    if failures:
        print(f"Failing combinations ({len(failures)}):")
        for combo, reason in failures:
            print(f"  - {combo} -> {reason}")
    else:
        print("All combinations passed; 0 failures.")


def main() -> None:
    with Session(engine) as session:
        comm_stats = _ensure_communities_and_memberships(session)
        waiting_ids = _ensure_forming_cohort(session)
        print(
            f"Communities ready: {comm_stats['communities']} "
            f"(new_here_added={comm_stats['new_here_created']}, "
            f"discussion_added={comm_stats['discussion_created']})."
        )
        print(f"Forming cohort waiting entries: {len(waiting_ids)}.")
        run_proof(session, waiting_ids)


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
