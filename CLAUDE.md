# CLAUDE.md

You are building 'st. Circles', a hackathon prototype for Student Tribe 
Challenge 04 (fix the loneliness behind social connectivity). Read 
BUILD_PACK.md fully before writing code. 
Stack: React 18 + Vite + TypeScript + Tailwind + React Query (frontend). 
FastAPI + SQLModel + SQLite + APScheduler + native WebSockets + Pydantic 
(backend). One LLM gateway module for all model calls. 
Non-negotiable rules: 
1. Deterministic code decides group membership and when the AI facilitator 
acts. The LLM only writes wording for an approved action. 
2. The facilitator context builder reads only profile fields the user marked 
shared plus Circle data. It must never import onboarding_messages, 
comfort_checks or reports. 
3. Never store or display friendship scores, contribution rankings, message-
count leaderboards or per-person activity counts. No streaks. 
4. All AI messages carry sender_type='ai' and a visible 'AI facilitator' 
label. The AI never pretends to be a student. 
5. Every LLM task has a scripted fallback, and the whole app runs with 
LLM_MOCK=1. 
6. All scheduled behaviour uses clock.now(circle_id), never datetime.now(). 
7. Seeded or simulated users have is_demo=true and are labelled 'Demo member' 
in the UI. 
8. Participation is optional: private skip on every activity turn, voice is 
opt-in, one-step leave with no reason. 
Working style: small commits, type hints everywhere, Pydantic models for 
every request and response, pytest for services (matching, facilitator 
policy, privacy boundary), no dead code. After each task, run the tests and 
list what you verified. If a requirement conflicts with these rules, stop and 
ask.
12 / 19
