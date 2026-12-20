# Social Circles: audit fixes, test results, limitations

Scope: `frontend/` (React 18, Vite, TypeScript strict, Tailwind 3, GSAP, Lenis, React Query) in demo mode. No backend exists; all data comes from the mock layer.

## 1. Fixed issues

| # | Priority | Area | Issue | Fix |
|---|---|---|---|---|
| 1 | P0 | Brand | "st. Circles" in logo title, wordmark, landing, `index.html` | Product-facing name is "Social Circles" everywhere; docs keep "st. Circles". |
| 2 | P0 | Privacy | Optional profile fields defaulted to shared | Every optional field defaults to private (`DEFAULT_SHARED`, all false). |
| 3 | P0 | Typography | Tailwind `fontSize` scale overridden (3xl = 64px, 4xl = 96px) | Default scale restored. Explicit `display-md/lg/xl` tokens added and used on page headings and the landing hero. |
| 4 | P0 | Onboarding | Invented `curiosity` interest when extraction found nothing | Removed. Empty result shows "Add at least one tag below." |
| 5 | P0 | Cache | Query keys fixed while the store's arrays changed (stale cache) | Keys include the live array length (threads, replies, projects, communities) and the blocked count. |
| 6 | P0 | Matching | Admin "Run matching" showed a hard-coded "Circle 14B is active" toast | Real deterministic matcher (`src/services/matching.ts`). Excludes incompatible students with reasons, forms a Circle only with at least 4 members and a shared interest, and the result is stored and shown in Admin. |
| 7 | P0 | Admin gating | `/admin` open to any visitor | Route wrapped in sign-in guard. Console renders only for the demo moderator (new "Moderator (demo)" sign-in). Others see an access message. |
| 8 | P0 | Community creation | "Create" only joined a non-existent ID; nothing was created | Community is stored with name and description, listed under Joined, persists across reloads. |
| 9 | P0 | Blocking | Blocked member's messages hidden in chat only; their threads, replies, and quotes still showed | Blocked members are filtered from threads and replies. Quotes of a blocked member's message show "A message from a blocked member is hidden." |
| 10 | P1 | Lenis | Lenis stayed active on the chat route after in-app navigation | `ScrollReset` moved to a layout effect, so it no longer calls a Lenis instance that is being destroyed. Verified: no `lenis` class on the room. |
| 11 | P1 | Motion | GSAP "target not found" warnings on several screens | Selector-based tweens guard against empty targets. Empty split-text is handled. Smoke run has zero console warnings. |
| 12 | P1 | Stability | Dead `useState` flags and effects with missing deps | Replaced with refs and store actions. A `useMemo` picker in Join avoids a render loop. |
| 13 | P1 | Hooks | 11 `useExhaustiveDependencies` warnings | Fixed the real ones. The rest are documented `biome-ignore` comments: they are deliberate animation triggers, and removing them would break motion. |
| 14 | P1 | Privacy | Check: does a skip leave a trace? | Checked in code (not in the browser): a skip writes no chat message, and the turn list shows names only, not turn state. |
| 15 | P2 | Buttons | Buttons without `type` could submit forms | Every `<button>` has an explicit type. All form submit buttons were checked and are `type="submit"`. |
| 16 | P2 | Copy | Room showed "Blocked: N" (a numeric count) | Replaced with "Blocked members are hidden for you." |
| 17 | P2 | Lint | No lint step; ESLint cannot run on TypeScript 7 | Lint uses Biome (`biome.json`, `npm run lint`). |
| 18 | P2 | Leftovers | `eslint-disable` comments from the old tooling | Removed. |

## 2. Verification (executed)

| Check | Command or script | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | Pass |
| Lint | `npm run lint` (Biome, `src`) | Pass: 0 errors, 0 warnings |
| Build | `npm run build` | Pass. Bundle `index-*.js` 433 kB |
| Matching logic | Compiled module run in Node: 4 scenarios | Pass: same result regardless of input order; a 5-person Circle forms with shared interests; lone or unmatchable students excluded with reasons; empty pool handled |
| Smoke, 390×844 | `qa/smoke.py 390 844 m` | Pass: 28 checks, 0 failures |
| Smoke, 768×1024 | `qa/smoke.py 768 1024 t` | Pass: 28 checks, 0 failures |
| Smoke, 1440×900 | `qa/smoke.py 1440 900 d` | Pass: 28 checks, 0 failures |
| Smoke, reduced motion, 390×844 | `REDUCED=1 qa/smoke.py 390 844 rm` | Pass: 28 checks, 0 failures |
| Community creation | `qa/flow_community.py` | Pass |
| Blocking | `qa/flow_block.py` | Pass |
| Lenis on chat route | `qa/flow_lenis_room.py` | Pass |
| Ink button contrast | White on `#1B1410` | 18.2:1 (AA requires 4.5:1) |
| AI message styling | Lavender `#EDE7FF`, text `#4B3A9E` | 7.3:1; "AI facilitator" pill on every AI message |
| Numeric counts on non-admin screens | grep for helped, likes, views, streak, rank | None found |

Smoke checks per step: page errors, console errors and warnings, 4xx/5xx and failed requests, horizontal overflow, the brand name, no fabricated fallback tag, "AI facilitator" label, "Demo member" labels, and the admin gate. Results: `qa/results-{m,t,d,rm}.json`.

Screenshots (regenerated): `qa/shots/{m,t,d,rm}-*.png`, at 390, 768, 1440, and reduced motion at 390.

## 3. Remaining limitations

- **Git history is not available.** The workspace is not a git repository, so per-screen commits for U0 to U9 cannot be verified or recreated. The zip contains the current state only.
- **Turn progression and facilitator policy** are verified by code review only, not by browser tests. The code gates AI posts and rounds by the facilitation ceiling (3, 3, 2, 1, 0, 0 by week) and advances turns on respond or skip. A browser test for each is still missing.
- **Reduced motion** is verified for stability, overflow, and Lenis state. It has not been checked motion by motion (each tween's reduced branch).
- **Matching** is verified in isolation, not through the UI. It is demo logic and makes no claim about real student outcomes.
- **Inspiration images** were not used (per instruction). The design follows UI_PROMPT section 3.
- **No backend.** Everything runs on the mock layer. Real auth, persistence, moderation, and privacy enforcement need server-side work.
- **Lint** uses Biome, not ESLint, because typescript-eslint rejects TypeScript 7.
- **Install** needs `npm install --legacy-peer-deps` because of the TypeScript 7 peer conflict.
- **Community cards** show the name and tags. The description appears on the community page.
- **Stale screenshots** from earlier runs (`qa/shots/fix-*.png`, `d-*`, `m-*`, `t-*`) were not all regenerated. The `d-`, `m-`, `t-`, and `rm-` sets above are current.

## 4. P0 and P1 status

- **P0: all 9 items fixed and verified.** Brand, privacy defaults, typography, onboarding fallback, cache keys, real matching, admin gating, community creation, blocking.
- **P1: fixed and verified,** except where the limitations above apply: Lenis on chat route, motion warnings, stability, hook correctness, and the skip-leaves-no-trace rule (checked in code, not in the browser).
- **Open:** browser-level verification of turn progression and facilitator policy, a full motion-by-motion reduced-motion pass, and the git history of the UI build.

## Round 2: onboarding, college search, profile, and test results (2026-12-20)

### Fixed
- Onboarding interests: "Pick any 3." with a live "X of 3 picked" counter. Extra picks are blocked.
- Onboarding language is multi-select. Year and language are skippable. Options use an aligned grid.
- College step: live OpenStreetMap Nominatim search, limited to India and to `amenity=college|university`. Shows a dropdown with town and state, keyboard navigation, a typed-name fallback, and an honest error state.
- `finishOnboarding` no longer fills in college, year, language, goal, availability, or adjacent interests the student skipped (no fabricated defaults).
- Default `me.language` no longer set to "English".
- Initials avatars removed from the onboarding orbit.
- Profile: "Adjacent interests" hidden when empty. Interest-tags empty state shown. Preview card sticky on desktop. Share toggles in two columns on md and up.
- Join: top spacing added so the "Auto-joined" pill is no longer cramped.
- Landing page rewritten to match image-2 (from the previous round).

### Test results (executed, this round)
| Check | Result |
|---|---|
| typecheck (`tsc --noEmit`) | pass |
| lint (`biome lint src`) | pass, 55 files |
| build (`npm run build`) | pass |
| smoke 390×844 | 28/28 pass |
| smoke 768×1024 | 28/28 pass |
| smoke 1440×900 | 28/28 pass |
| smoke 390×844 reduced motion | 28/28 pass |
| smoke 1440×900 reduced motion | 28/28 pass |
| flow_community (community creation) | pass |
| flow_block (blocked text hidden) | pass |
| flow_lenis_room (Lenis off on chat route) | pass |
| flow_onboarding 390 and 1440 (multi-select, live college search) | pass |
| horizontal overflow, all 10 routes, 390 and 1440 | 0 px on every route |

### Remaining limitations (not verified this round)
- No per-element exhaustive test. Smoke covers 28 checks, not every control on every page.
- Circle, Home, Notes, and Settings alignment: overflow and visual checks only. No detailed alignment pass was completed.
- Facilitator policy engine, report/moderation queue, and admin gating from the full audit list were not re-verified here.
- Nominatim data quality: some results are towns tagged as colleges (for example "Vijayawada" with the college tag). These are not filtered.
- Nominatim usage policy asks for at most 1 request per second with an identifying User-Agent. The browser cannot set the User-Agent. The 400 ms debounce and request cancellation reduce load, but production needs a proxy or a different geocoder.
- Demo sign-in fixture (`store.ts`, sign-in helper) still sets a sample college and interests for demo use. It is demo data, not onboarding defaults.
- Screenshots: `qa/shots/onb-*`, `after-*`, and `before-*`.
