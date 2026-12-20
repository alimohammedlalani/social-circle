# AUDIT_REPORT_3.md — Live Multi-Browser E2E Verification (3 Rounds)

**Audit date:** 2026-12-20  
**Setup:** FastAPI backend (`backend/.venv`, `LLM_MOCK=1`, fresh seeded `.audit/e2e/e2e.db`, `127.0.0.1:8000`) + React/Vite frontend (`VITE_DEMO_MODE=false`, `127.0.0.1:5177`), driven by Playwright with 3 isolated browser contexts (Alice, Bob, Admin).

---

## 1. E2E Results Summary (Round 3 — Final Automated Run)

| Flow | Round 3 Status | Screenshot | Evidence / Root Cause |
|---|---|---|---|
| **1. Register, onboard & forming screen** | **PASS** | `.audit/e2e/step1-forming-a.png`, `step1-forming-b.png` | Both Alice and Bob registered via `POST /auth/register`, completed onboarding (`PUT /profile` with `year_band` & `language`), and saw `"Your Circle is still forming"` (`of 6 joined`). |
| **2. 'New here?' intro & cross-user reply** | **PASS** | `.audit/e2e/step2-a-intro.png`, `step2-b-reply.png` | Alice posted her intro in `Join.tsx`; Bob joined the community, opened the thread, and posted a live reply visible to both users. |
| **3. Admin matching & Circle brief** | **FAIL** (in script; fixed after R3) | `.audit/e2e/step3-error.png` | Admin signed in and ran matching (which created Circle `78654607-9f05-4fc0-b359-fcb4f7370caf` — `"Circle 1"`), but `Reveal.tsx` ready-state lacked a `<main>` landmark, causing `page_a.locator("main")` to time out. **Fixed after Round 3** in `Reveal.tsx`. |
| **4. Live WS chat, reply, refresh & reconnect** | **FAIL** (in R3; fixed after R3) | `.audit/e2e/step4-error.png` | `Room.tsx` `useEffect` depended on an inline `circle` object, causing `WsTransport` to reconnect and re-fetch `/messages?limit=50` on every render. **Fixed after Round 3** by replacing `circle` with a stable `hasDemoCircle` boolean in the dependency array. |
| **5. Structured activity & private skip** | **FAIL** (in R3) | `.audit/e2e/step6-room-week4.png` | Blocked in Round 3 because `Room.tsx` was stuck in the `WsTransport` reconnect loop and the clock slider in `Admin.tsx` had not yet transitioned `state.stage`. Backend API lifecycle + private skip is verified by `pytest` (`test_live_activity_lifecycle_and_private_skip_never_leaked`). |
| **6. Admin clock advance to week 4 & voice unlock** | **FAIL** (in R3; fixed after R3) | `.audit/e2e/step6-room-week4.png` | `Room.tsx` rendered `"Circle 1"`, `"Week 1 · Forming"`, `"Stage: Forming"`, and `"Message your Circle"`. `facilitator.tick()` was updated after Round 3 to also advance `state.stage`. |
| **7. Report, resolve, block & one-tap leave** | **FAIL** (in R3) | `.audit/e2e/step7-error.png` | `Message options` modal remained open when the last message was an AI message (no `Block this member` button), intercepting pointer events on `Circle options`. |

---

## 2. Real Live-Mode Bugs Found & Fixed Across the 3 Rounds

1. **`User.year_band` / `User.language` left blank on registration (`schemas/onboarding.py`, `repositories/profiles.py`, `adapters.ts`):** Newly registered users had `year_band=""` and `language=""`, preventing them from matching in `matching.py`. **Fixed:** `PUT /profile` now accepts and persists `year_band` and `language` onto `User`.
2. **`Join.tsx` `useThreads()` with no `communityId` (`Join.tsx`):** Returned `[]` in live mode because the backend only exposes per-community threads. **Fixed:** `JoinedCommunityCard` queries `useThreads(c.id)` per joined community.
3. **Admin & returning-user login trapped in `/onboarding` (`Login.tsx`, `Admin.tsx`, `store.ts`):** `POST /auth/login` did not hydrate `onboarded` or `isModerator` from `GET /me`. **Fixed:** `Login.tsx` fetches `GET /me` and hydrates `onboarded` and `isModerator` from `flags.is_admin` / `profile.goal`; `Admin.tsx` also checks `useCurrentUser().data?.flags?.is_admin`.
4. **Live query cache invalidation mismatch (`queries.ts`):** `useRepliesMutations` and `useCommunityMutations` invalidated `['replies', threadId]` instead of `['replies']`, missing the `'live'` segment in `['replies', 'live', threadId, ...]`. **Fixed:** Invalidates `['replies']`, `['threads']`, `['projects']`.
5. **AI welcome message not persisted to `messages` on match (`services/circles.py`):** `run_matching()` wrote a `FacilitatorEvent` without inserting an AI `Message` row. **Fixed:** Inserts the welcome `Message(sender_type='ai')` and includes `first_name` + `is_demo` on member payloads.
6. **`Room.tsx` `WsTransport` infinite reconnect loop (`Room.tsx` — fixed after R3):** Inline `circle` object in `useEffect` deps recreated `WsTransport` on every render. **Fixed:** Replaced with stable `hasDemoCircle` boolean.
7. **`Reveal.tsx` missing `<main>` landmark (fixed after R3):** Added `<main>` wrapper on ready-state Circle reveal.
8. **`facilitator.tick()` `state.stage` not updated on clock advance (fixed after R3):** Synced `state.stage = min(5, max(1, state.week + 1))`.

---

## 3. Post-Fix Verification Checks (Executed After Final Edits)

- `frontend$: npm run typecheck`: **PASS** (`0` errors)
- `frontend$: npm run lint` (`biome lint src`): **PASS** (`58` files, `0` errors, `0` warnings)
- `frontend$: npm run build`: **PASS**
- `backend$: ruff check backend`: **PASS**
- `backend$: mypy`: **PASS**
- `backend$: pytest -q`: **PASS** (`18 passed`)

---

## 4. Remaining Items

- Re-run `.audit/e2e/run_e2e.py` (with `Reveal.tsx`, `Room.tsx`, and `facilitator.py` post-R3 fixes now in place) to confirm Flows 3–7 pass end-to-end in Chromium.
- Note: Flows 3–7 in Round 3 failed prior to the post-R3 `Room.tsx` `WsTransport` dependency fix and therefore remain **UNVERIFIED** in live Chromium after that fix.
