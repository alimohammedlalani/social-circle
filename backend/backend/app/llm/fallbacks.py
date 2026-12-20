from __future__ import annotations

from typing import Any

INTEREST_TAXONOMY = (
    "android development",
    "applied machine learning",
    "badminton",
    "competitive programming",
    "data visualisation",
    "digital art",
    "open source",
    "product design",
    "robotics",
    "Telugu cinema",
    "Urdu literature",
)


def fallback(task: str, context: object) -> dict[str, Any]:
    if task == "R1":
        text = str(context.get("text", "")).lower() if isinstance(context, dict) else ""
        interests = [item for item in INTEREST_TAXONOMY if item.lower() in text][:3]
        words = [word for word in text.replace("\n", " ").split() if word.isalpha()][:24]
        return {
            "interests": interests,
            "adjacent_interests": [],
            "summary": " ".join(words) or None,
            "needs_clarification": not bool(interests),
        }
    if task == "R2":
        shared = context.get("shared_interests", []) if isinstance(context, dict) else []
        return {
            "text": f"A Circle built around {', '.join(shared[:3]) or 'shared curiosity'}. "
            "Start small, and share only what feels comfortable."
        }
    if task == "R3":
        return {
            "text": "Welcome - what is one small thing you would enjoy talking about this week? 🌿"
        }
    if task == "R4":
        text = str(context.get("text", "")).lower() if isinstance(context, dict) else ""
        if any(term in text for term in ("hurt myself", "suicide", "unsafe", "emergency")):
            return {
                "text": "I’m glad you said something. Please use the report button and contact "
                "local emergency or student support services now.",
                "flag_for_review": True,
            }
        shared = context.get("shared_interests", []) if isinstance(context, dict) else []
        topic = shared[0] if shared else "a shared interest"
        return {
            "text": f"You can use Circle chat or try a topic about {topic}.",
            "flag_for_review": False,
        }
    if task == "R5":
        return {
            "category": "other",
            "severity": "low",
            "rationale": "A human reviewer should assess the context.",
        }
    return {"text": "Welcome - take your time and share only what feels comfortable."}
