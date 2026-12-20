from app.llm.fallbacks import fallback
from app.llm.gateway import output_is_safe


def test_adversarial_output_is_rejected() -> None:
    assert not output_is_safe({"text": "Aarav is quiet and seems anxious."}, {})
    assert not output_is_safe(
        {"text": "Your secret college is useful."}, {"unshared_fields": ["secret college"]}
    )


def test_urgent_help_fallback_is_safe() -> None:
    result = fallback("R4", {"text": "I might hurt myself"})
    assert result["flag_for_review"] is True
    assert "report" in result["text"].lower()
