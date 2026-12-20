"""Pure deterministic circle matching policy; this module has no IO dependencies."""

from __future__ import annotations

from dataclasses import dataclass
from random import Random

YEAR_BANDS = ("first_year", "second_year", "third_year", "final_year", "postgraduate")


@dataclass(frozen=True)
class Candidate:
    user_id: str
    college: str
    year_band: str
    language: str
    goal: str
    availability: frozenset[str]
    interests: frozenset[str]
    adjacent_interests: frozenset[str]
    initiator_style: str


@dataclass(frozen=True)
class MatchGroup:
    members: tuple[Candidate, ...]
    provisional: bool = False


@dataclass(frozen=True)
class MatchResult:
    groups: tuple[MatchGroup, ...]
    left_in_pool: tuple[Candidate, ...]


KNOWN_STYLES = frozenset({"start", "join", "watch"})


def _goals_compatible(a: str, b: str) -> bool:
    ga, gb = a.strip().lower(), b.strip().lower()
    if not ga or not gb:
        return False
    if ga == gb:
        return True
    return {ga, gb} == {"friends", "hobbies"}


def eligible(a: Candidate, b: Candidate) -> bool:
    """Hard pair filters: compatible goal, time, language and adjacent academic year."""
    return (
        _goals_compatible(a.goal, b.goal)
        and bool(a.availability & b.availability)
        and a.language == b.language
        and _year_distance(a.year_band, b.year_band) <= 1
    )


def score(group: tuple[Candidate, ...], candidate: Candidate) -> int:
    shared_specific = len(_group_specific_interests((*group, candidate)))
    pairwise_overlap = len(
        set().union(*(member.interests for member in group)) & candidate.interests
    )
    adjacent = len(
        set().union(*(member.adjacent_interests for member in group)) & candidate.interests
    )
    same_college_pairs = sum(member.college == candidate.college for member in group)
    base = 3 * shared_specific + pairwise_overlap + adjacent + min(2 * same_college_pairs, 4)
    # Soft initiator-style balance penalty (-5) only when >= 3 members have a known style.
    proposed = (*group, candidate)
    known = [m.initiator_style for m in proposed if m.initiator_style in KNOWN_STYLES]
    if len(known) >= 3 and len(set(known)) == 1:
        base -= 5
    return base


def build_groups(
    pool: list[Candidate], target: int = 6, min: int = 4, max: int = 8, seed: int = 0
) -> MatchResult:
    """Use least-matchable seeds and greedy deterministic additions; retain unplaced people."""
    if not (2 <= min <= target <= max):
        raise ValueError("Require 2 <= min <= target <= max")
    rng = Random(seed)
    remaining = list(pool)
    groups: list[MatchGroup] = []
    while remaining:
        seed_candidate = _least_matchable(remaining, rng)
        remaining.remove(seed_candidate)
        members = [seed_candidate]
        while len(members) < max:
            choices = [candidate for candidate in remaining if _can_add(tuple(members), candidate)]
            if not choices or len(members) >= target:
                break
            choices.sort(
                key=lambda candidate: (-score(tuple(members), candidate), candidate.user_id)
            )
            selected = choices[0]
            members.append(selected)
            remaining.remove(selected)
        if len(members) >= min and _valid_group(tuple(members)):
            groups.append(MatchGroup(tuple(members)))
        elif len(pool) < min and _valid_group(tuple(members), allow_short=True):
            groups.append(MatchGroup(tuple(members), provisional=True))
        else:
            remaining.extend(members)
            break
    return MatchResult(tuple(groups), tuple(sorted(remaining, key=lambda item: item.user_id)))


def explanation(group: MatchGroup) -> dict[str, object]:
    members = group.members
    shared = sorted(_group_specific_interests(members))
    college_mix = {
        college: sum(member.college == college for member in members)
        for college in sorted({m.college for m in members})
    }
    applied = [
        "matching goal",
        "shared language",
        "availability overlap",
        "adjacent year bands",
        "college cap",
    ]
    return {
        "applied_constraints": applied,
        "shared_interests": shared,
        "college_mix": college_mix,
        "scores": {
            member.user_id: score(tuple(m for m in members if m != member), member)
            for member in members
        },
        "text": _explanation_text(shared, members, group.provisional),
    }


def _can_add(group: tuple[Candidate, ...], candidate: Candidate) -> bool:
    return (
        sum(member.college == candidate.college for member in group) < 3
        and any(eligible(candidate, member) for member in group)
        and _valid_group((*group, candidate), partial=True)
    )


def _valid_group(
    members: tuple[Candidate, ...], partial: bool = False, allow_short: bool = False
) -> bool:
    if not members:
        return False
    if any(sum(member.college == other.college for other in members) > 3 for member in members):
        return False
    if len(members) > 1 and not all(
        any(eligible(member, other) for other in members if other != member) for member in members
    ):
        return False
    if not partial and not allow_short and len(members) < 4:
        return False
    return not (len(members) >= 3 and not _group_specific_interests(members))


def _group_specific_interests(members: tuple[Candidate, ...]) -> set[str]:
    all_interests = set().union(*(member.interests for member in members)) if members else set()
    return {
        interest
        for interest in all_interests
        if sum(interest in member.interests for member in members) >= 3
    }


def _least_matchable(pool: list[Candidate], rng: Random) -> Candidate:
    counts = {
        candidate.user_id: sum(eligible(candidate, other) for other in pool if other != candidate)
        for candidate in pool
    }
    lowest = min(counts.values())
    candidates = sorted(
        (candidate for candidate in pool if counts[candidate.user_id] == lowest),
        key=lambda candidate: candidate.user_id,
    )
    return candidates[rng.randrange(len(candidates))]


def _year_distance(a: str, b: str) -> int:
    try:
        return abs(YEAR_BANDS.index(a) - YEAR_BANDS.index(b))
    except ValueError:
        return 99


def _explanation_text(shared: list[str], members: tuple[Candidate, ...], provisional: bool) -> str:
    prefix = "Provisional circle: " if provisional else ""
    interest_text = ", ".join(shared) if shared else "compatible schedules"
    return (
        f"{prefix}This group shares {interest_text} and has overlapping availability "
        f"in {members[0].language}."
    )
