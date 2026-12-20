from typing import cast

from app.services.matching import Candidate, build_groups, eligible, explanation, score


def candidate(index: int, **overrides: object) -> Candidate:
    values: dict[str, object] = {
        "user_id": str(index),
        "college": f"College {index % 3}",
        "year_band": "second_year",
        "language": "English",
        "goal": "friends",
        "availability": frozenset({"Sat 7pm"}),
        "interests": frozenset({"robotics", "badminton"}),
        "adjacent_interests": frozenset(),
        "initiator_style": "start" if index == 0 else "join",
    }
    values.update(overrides)
    return Candidate(**values)  # type: ignore[arg-type]


def test_hard_constraints_and_college_cap_hold() -> None:
    pool = [candidate(index) for index in range(6)] + [candidate(9, language="Hindi")]
    result = build_groups(pool, seed=3)
    for group in result.groups:
        for member in group.members:
            assert sum(peer.college == member.college for peer in group.members) <= 3
            assert member.language == "English"


def test_result_is_deterministic_and_explanations_are_truthful() -> None:
    pool = [candidate(index) for index in range(6)]
    first = build_groups(pool, seed=42)
    second = build_groups(pool, seed=42)
    assert first == second
    details = explanation(first.groups[0])
    shared = cast(list[str], details["shared_interests"])
    assert set(shared) <= set.intersection(
        *(set(member.interests) for member in first.groups[0].members)
    )


def test_short_pool_is_only_provisional() -> None:
    result = build_groups([candidate(index) for index in range(3)], min=4, seed=1)
    assert result.groups and result.groups[0].provisional


def test_goal_compatibility_and_neutral_initiator_style() -> None:
    a = candidate(0, goal="friends", initiator_style="")
    b = candidate(1, goal="hobbies", initiator_style="")
    c = candidate(2, goal="study", initiator_style="")
    d = candidate(3, goal="build", initiator_style="")
    assert eligible(a, b)
    assert not eligible(a, c)
    assert not eligible(c, d)

    # Empty initiator_style still forms a valid group without requiring "start".
    pool = [candidate(i, initiator_style="") for i in range(4)]
    res = build_groups(pool, seed=7)
    assert len(res.groups) == 1
    assert len(res.groups[0].members) == 4

    # Soft penalty (-5) applies when >= 3 known styles are identical.
    same_style_group = (
        candidate(10, initiator_style="join"),
        candidate(11, initiator_style="join"),
    )
    assert score(same_style_group, candidate(12, initiator_style="join")) == (
        score(same_style_group, candidate(12, initiator_style="start")) - 5
    )
