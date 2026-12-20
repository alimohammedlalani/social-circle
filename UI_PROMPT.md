# st. Circles: UI Build Prompt (GSAP + Lenis)

Save as `UI_PROMPT.md` in the repo root next to `BUILD_PACK.md` and `CLAUDE.md`. Paste "Prompt U0" first, then U1 to U9 in order. Read `BUILD_PACK.md` fully before writing any UI code. The rules in `CLAUDE.md` still apply. If anything here conflicts with them, stop and ask.

Assets expected in the repo: the logo image and the four inspiration images, placed in `frontend/src/assets/reference/`.

---

## Prompt U0: Design and motion foundation

You are building the complete frontend UI for **st. Circles**. This is the animated, polished layer over the product defined in BUILD_PACK.md. The UI replaces Framer Motion with **GSAP + Lenis**. Remove Framer Motion from the stack.

### 0. Stack changes
- React 18, Vite, TypeScript, Tailwind, React Query, React Router (as before).
- Add: `gsap`, `@gsap/react` (`useGSAP`), `lenis`, `@fontsource-variable/inter-tight`, `@fontsource-variable/inter`.
- GSAP plugins in use: `ScrollTrigger`, `Flip`, `SplitText`, `Draggable`, `MorphSVG` only if needed. Register once in `lib/motion/gsap.ts`.
- No other animation libraries. No CSS keyframes except the reduced-motion fallbacks.

### 1. Brand
- Logo reference: `assets/reference/` (white interlocking-rings mark + "Social Circles" wordmark on an orange to peach to soft-yellow mesh gradient with concentric soft arcs).
- Recreate the mark as a clean inline SVG component `<Logomark />` (two interlocked rings with the over/under crossing, stroke-based, `currentColor`). Wordmark in Inter Tight, weight 700, tracking -0.03em. Product name in UI copy is **st. Circles** (lowercase "st.").
- Signature motif: **concentric soft arcs on a mesh gradient** (taken from the logo background). Use it for hero, Circle reveal, unlock moment and empty states. Build it once as `<ArcField />` (SVG or layered radial gradients plus a grain overlay) with slow GSAP drift (30 to 60 s yoyo loops, transform only).

### 2. Design tokens (Tailwind theme + CSS variables)
Warm, calm, human. A friendly notebook, not a feed.

| Token | Value |
|---|---|
| `bg` | `#FFF8F2` warm off-white |
| `surface` | `#FFFFFF` |
| `ink` | `#1B1410` |
| `muted` | `#6F645C` |
| `line` | `#EADFD6` |
| `brand-orange` | `#F8731F` |
| `brand-amber` | `#F7A03C` |
| `brand-sun` | `#F2E27A` |
| `brand-peach` | `#EFB9A6` |
| `brand-rose` | `#EC6B7E` |
| `ai` (lavender bg) | `#EDE7FF`, text `#4B3A9E` |
| Pastel tints for cards | blue `#E3ECFF`, cream `#FFF1D6`, mint `#DFF3E7`, lilac `#EADFFF`, peach `#FFE3D3` |

- `brand-gradient`: mesh from orange to amber to sun to peach, rose in one corner (see logo).
- Primary buttons are **ink-black pills with white text** (like the inspirations), not orange fills. White on orange fails 4.5:1. White text on the gradient is allowed only at 24px+ bold (3:1). Verify every pair; body text must be 4.5:1.
- Radius: 16px default, 24px for cards and panels, 999px for pills. 8px spacing grid.
- Shadows: soft and warm, e.g. `0 20px 50px -20px rgba(120,60,20,.25)`. No hard borders except 1px `line`.
- Type: display Inter Tight (tight tracking, big sizes, fluid `clamp`), body Inter. Scale: 12 / 14 / 16 / 20 / 28 / 40 / 64 / 96.
- Grain: a subtle SVG noise overlay (opacity .06) on gradient surfaces, as in inspiration 3.
- AI messages and AI surfaces: lavender background plus an **"AI facilitator" pill** with a small spark icon. Always visible. Never use lavender for anything human.
- Demo members: a small neutral **"Demo member"** tag next to the name, everywhere a seeded user appears.

### 3. How to use the four inspirations (adapt, do not copy)
1. **Social feed dashboard** (rounded floating app shell, left nav, centre feed of pastel-tinted post cards, right rail): use for the desktop shell of Communities home, Community page and Thread. Pastel-tinted thread cards, rounded 24px shell on a soft gradient backdrop, stories-style rail becomes "Communities for you" and "New here?" cards.
2. **Gradient profile card** (white card plus inverted full-gradient card, avatar overlapping a gradient banner, stat row, big pill CTA): use for **Circle member cards** and the Circle card. White variant and gradient variant are both used.
3. **Floating pill nav with centred blue plus**: the **mobile bottom nav** and the desktop floating dock for the Circle room. Active tab is a white pill that slides (GSAP Flip) between items. The centre action is a round ink or brand button ("Start a thread" or "Say something").
4. **Onboarding with orbiting avatars + glass notification card**: use for the **onboarding intro and Circle reveal**. Avatars orbit a centre disc; the glass card slides in ("Your Circle is forming").

**Conflicts with product rules. The rules win:**
- Inspiration 1 shows view counts, unread badges, like counts and follower buttons. **Do not render any of them.** No red badges, no counters, no follower or rating or post stats, no streaks, no rankings. Nav items show a quiet dot at most, never a number.
- Inspiration 3 shows rating, posts and followers. Replace the stat row with **non-quantified facts**: shared interests (chips), college, "Week 2 · Common ground", start time.
- Reactions are cut. Thread replies have only "This helped me", settable by the asker only, with no visible counts.

### 4. Motion system (GSAP + Lenis)
**Lenis setup** (`lib/motion/lenis.ts`), a single instance created at app root:
```ts
const lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true });
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.on('scroll', ScrollTrigger.update);
```
- Provide `useLenis()` hook, `scrollTo` helper, and stop/start on modals and drawers.
- Any independently scrolling container (chat list, activity panel, modals, admin tables, textareas) gets `data-lenis-prevent`.
- Destroy and recreate cleanly on route change. Scroll to top on navigation.
- Disable Lenis entirely under `prefers-reduced-motion` and on the Circle room chat route.

**GSAP rules**
- All animation lives in components via `useGSAP({ scope })` or `gsap.context`. Always revert on unmount. No global leaks, no animations on unmounted nodes.
- Animate **transform and opacity only** (plus `clip-path` for reveals). Never animate layout properties. Use `will-change` sparingly.
- Standard eases: entrances `expo.out` or `power3.out`; exits `power2.in`; physical moves `power3.inOut`. Never `bounce` or `elastic` except the one celebratory moment in the Unlock screen.
- Durations: micro 0.2 to 0.3 s, component 0.5 to 0.7 s, section 0.9 to 1.2 s. Stagger 0.06 to 0.1 s.
- Build reusable primitives in `lib/motion/`: `<Reveal>` (fade-up on enter), `<SplitReveal>` (SplitText line or word reveal for headings), `<Stagger>`, `useMagnetic()` for primary buttons (small, 8px max pull), `useParallax()`, `usePageTransition()` (wipe from the ArcField, 0.5 s), `useCountless()` (see below).
- Use `Flip` for: nav pill slide, chip select to profile tag move, card to expanded view, reordering.
- **Reduced motion**: wrap everything in `gsap.matchMedia()`. Under `(prefers-reduced-motion: reduce)` use opacity-only 0.15 s fades, no parallax, no scrub, no orbit, no marquee, no Lenis.
- **Motion must never encode a score or count.** No animated numbers. The only "progress" visuals are group-level (stage track, shared activity bar, independence ring).
- Performance: 60fps on a mid phone. No more than 2 simultaneous looping ambient animations on screen. Pause loops when the tab is hidden or off-screen (ScrollTrigger `onToggle`).
- Mobile first. Verify at 390, 768 and 1440 widths.

### 5. Accessibility
Keyboard navigable, visible focus rings (2px ink with 2px offset), semantic landmarks, `aria-live="polite"` for chat and facilitator events, all motion respects reduced-motion, no information by colour alone, 4.5:1 text contrast, hit targets 44px.

### 6. Frontend architecture
```
frontend/src/
  assets/{brand,reference}/
  lib/motion/{gsap.ts,lenis.ts,Reveal.tsx,SplitReveal.tsx,Stagger.tsx,usePageTransition.ts,useMagnetic.ts}
  components/ui/        Button, Chip, Pill, Card, Avatar, Modal, Toggle, Tabs, Toast, Skeleton, EmptyState, ProgressBar
  components/brand/     Logomark, Wordmark, ArcField, GrainOverlay
  components/circle/    MemberCard, CircleCard, ChatMessage, AiPill, ActivityPanel, StageTrack, IndependenceRing, ComposerBar
  components/layout/    AppShell, FloatingDock, BottomNav, PageTransition
  pages/                (one per screen in section U1 to U9)
  api/                  typed client + mock layer
```
- **Mock layer**: `VITE_USE_MOCK=1` serves fixtures from `api/mock/` and a fake WebSocket emitter (a simulated Circle with 3 chatting demo members and scripted AI facilitator events). The whole UI must be demoable with no backend. Real client and mock share the same TypeScript types. Mocks are labelled demo data.
- Reuse the Pydantic-derived types; hand-write them in `api/types.ts` to match BUILD_PACK section 4.4 and 4.5.

### 7. Working style
Small commits, one per screen. After each prompt: run `tsc --noEmit`, lint and build, take screenshots at 390 and 1440, and list what you verified. No dead code. Do not add features beyond BUILD_PACK.

Confirm you have read BUILD_PACK.md and this document, then complete **Prompt U1**.

---

## Prompt U1: App shell, primitives, brand, motion core

Build everything in sections 1 to 6 above that other screens depend on: tokens in Tailwind, fonts, `<Logomark />`, `<Wordmark />`, `<ArcField />`, grain, Lenis plus GSAP bootstrap, all `lib/motion` primitives, all `components/ui`, `AppShell` (desktop: rounded floating shell on a soft gradient backdrop with left nav and optional right rail; mobile: `BottomNav` floating pill with sliding active state and a centre action), `PageTransition`, router, auth guard stub. Include a hidden `/styleguide` route showing every component, colour pair with its contrast ratio, and motion primitive.
**Done when:** `/styleguide` renders, Lenis smooth-scrolls it, reduced-motion disables motion, and the nav pill slides with Flip.

## Prompt U2: Landing page (the pitch, scroll-driven)

One promise, one **Start** button. A full-bleed scroll story on the brand gradient and ArcField.
1. **Hero**: `<Logomark />` rings animate into their interlock (strokes draw, then slide together, 1.2 s). Headline reveals line by line with SplitText: *"Belong in five minutes."* Sub: one line from the product definition. Start button (magnetic). Floating member avatars (demo) drift softly in parallax.
2. **Pinned scroll story** (ScrollTrigger pin and scrub): three beats, **Communities** (open front door: chips fly into a room), **Circles** (six avatars gather into a ring), **Independence** (see 3).
3. **Facilitation dial**: scrubbing moves the **independence ring** from level 3 to 0. The lavender AI ring shrinks and fades while the members' ring grows. Caption changes: *Active host, Structured guide, Rotation only, Members run it.* This is the product's thesis. Make it beautiful.
4. **Principles**: 7 principles as pastel cards that stagger in, including "no streaks, no scores, no rankings".
5. **Closing CTA**: ArcField, large *"Start"*, short line that it ends cleanly after four weeks.
Mobile: no pin; sections stack with Reveal. Footer with Demo script and Admin links (labelled demo).
**Done when:** the scroll story scrubs smoothly on Lenis, nothing janks at 390px, and with reduced-motion everything is static but complete.

## Prompt U3: Login and Quick start onboarding (target about 90 seconds)

- **Login**: college-email magic link (mocked), centred card on ArcField, "Sign in as demo user" shortcut list (demo-labelled).
- **Intro** (inspiration 4): avatars orbit a centre disc (looping `rotation` on parent with counter-rotation on children). Copy: "Inspired people". One CTA. Orbit pauses off-screen.
- **Quick start stepper** (chip-based, never waits on an LLM, progress bar, skip allowed on non-essentials): interests (pick 1 to 3), college, goal (friends / study / build), one or two availability slots, language, year band, and the single chip *"In new groups I usually: start conversations / join in / watch first"*. Each step: previous card exits (x -24 + fade), next enters; chips pop with a small stagger and selected chips animate with Flip into a "your picks" tray at the top.
- **Free text step**: "Anything else you're into or working on?" then `POST /onboard/extract`. Show a calm skeleton (no spinner theatre); returned tags land as editable chips (Flip). Fallback works with `LLM_MOCK`.
- **Auto-join screen**: 1 to 2 communities slide in, the pinned "New here?" one-tap answer posts instantly with a soft confirm.
**Done when:** a new user finishes in under 90 s of interaction on mobile width and ends on the Circle reveal route.

## Prompt U4: Profile review and sharing controls

Gate before anything is shared. Editable interest and adjacent-interest tags; per-field **share toggles** (interests, college, year band, goal, availability, language) with a plain explanation line each; a live **"What the AI and your Circle can see"** summary panel that updates as toggles flip (animate rows in/out with Flip, dim unshared fields). Use the inverted gradient profile-card style (inspiration 3) as the live preview of the member card others will see. Primary button: "Looks right".
**Done when:** toggling a field immediately changes the preview and the summary, and nothing is shown that is not toggled on.

## Prompt U5: Communities home, Community page, Thread

Use the feed-dashboard layout (inspiration 1) without counts.
- **Communities home**: Suggested vs Joined, create button, pastel-tinted community cards (hover: tilt 3° plus lift, 0.3 s), welcoming empty states with ArcField illustration.
- **Community page**: tabs (Threads · Project board) with a sliding underline pill (Flip). Pinned **New here?** thread at top with a one-tap prompt. Composer ("Share something") with chips only for what exists (text, link). No view counts, no like counts.
- **Thread**: replies in soft pastel cards; **"This helped me"** visible and active only to the asker; no counts anywhere; private **thank-you** note modal (recipient-only, with "Only they will see this" copy).
- **Project board**: "Looking for" posts with skill chips; **I'm in** button; at 3 or more joins, show a quiet "Form a project Circle" action.
Scroll-triggered Reveal on cards; keep it subtle (feed should feel calm).
**Done when:** a user can find, join, post, reply and mark helped, and a search of the DOM finds no numeric count of likes, helped marks, views or members' activity.

## Prompt U6: Circle reveal (the signature moment)

Route `/circle/reveal`, full ArcField, orbit motif (inspiration 4).
1. Glass notification card slides in from the top: **"Your Circle is forming: 4 of 6 joined. Starts Saturday 7pm."**
2. A ring of six slots. Four member avatars fly in along the ring (staggered, `expo.out`) and settle; two dashed empty slots pulse softly (looping `opacity`, 2 s).
3. Member cards (first name, college, shared tags only, "Demo member" tag where relevant) fan out below using the profile-card style (white and gradient variants alternate). Click to expand with Flip.
4. **Common-ground brief** card (up to 3 overlaps, a suggested first activity, closing line "this is a starting point") reveals with SplitText. First-activity preview card. Start time block.
5. **Enter your Circle** button (magnetic), which morphs via an ArcField wipe into the Circle room.
Respect consent: only shared fields are shown. Never claim friendship ("you will be friends").
**Done when:** the entire sequence plays in under 6 s, can be skipped with one click, and falls back to a simple fade under reduced-motion.

## Prompt U7: Circle room, Activity, Unlock moment

**Circle room** (desktop: chat centre, right panel with activity and stage; mobile: chat with a bottom sheet for the activity and members, with the floating dock):
- Chat list with direct-reply grouping (quoted parent preview, thread line), composer with "reply to" chip, connection status dot, reconnect backfill state. Messages enter with 0.25 s fade-up, but no scroll-jacking: the chat list is `data-lenis-prevent`.
- **AI messages**: lavender soft background plus the **"AI facilitator"** pill, always. System messages are muted centred text. Blocked users' messages are hidden for the blocker. Safety menu on every message and member: Report (one step), Block, Leave.
- **Stage track**: Forming, Familiarity, Common ground, Reciprocity, Ownership, Decision. Current stage highlighted, with a progress marker that **animates only when the whole group advances**.
- **Independence ring** (reuse from the landing page) shows the current facilitation level 3, 2, 1, 0 for everyone to see.
- **Members** list: first names, shared tags, no activity indicators of any kind.
- **Leave**: one tap, no reason asked, confirmation-free but with an undo toast for 5 s, then a respectful "Explore another Circle" screen. No failure language.

**Activity panel**: prompt, **whose turn it is** (name highlighted with a soft ring), respond box, **private Skip** (never shown to the group as a skip; the turn simply passes and the UI says nothing), reply-to-someone selector, a group-level shared progress bar (no individual progress). Templates: reciprocal intro round, shared-interest question, paired conversation. "Turn passes" is an animated highlight slide (Flip) to the next member.

**Unlock moment**: milestone banner on ArcField ("Your Circle reached a milestone"), one celebratory GSAP timeline (the only place `back.out` is allowed): rings glow and a voice-note icon unlocks. Individual **opt-in toggle** for voice, clear note "Text always works". Voice is demo-only: a record button, stored audio blob, playback in chat flagged "Prototype".
**Done when:** three mocked members chat with correct reply threading, an activity completes, and the stage track and unlock appear.

## Prompt U8: Settings, memory, trust, P1 surfaces

- **Settings and memory**: sharing toggles, **AI memory** list (approved shared context the facilitator holds) with per-item delete, leave Circle.
- **Report flow**: bottom sheet or modal, categories plus optional note, calm confirmation.
- **Private thank-you** notes inbox (recipient-only; no counts, no "new" badge, only a quiet dot).
- **Weekly comfort check-in**: one private 1 to 5 question as a gentle card on Circle home, with an "Adjust my experience" result (smaller or different format). Never visible to the group.
- **Week-5 continuation decision**: four options (Continue, Change focus, New Circle, End). "End" is dignified, with a clean closing animation (rings gently separate). No guilt copy.

## Prompt U9: Admin, Demo script, polish and hardening

- **Admin** (`/admin`): moderator queue (filter, resolve, dismiss, optional triage suggestion shown as a suggestion only), "Run matching" button, **demo clock** slider (weeks 0 to 5) with a **Tick facilitator** button. Dragging the slider scrubs the Circle room's stage track and independence ring live (this is the demo's key moment: facilitation falls 3 to 0, AI stops posting, voice unlocks). Use `Draggable` or a styled range input with a GSAP-animated thumb. "Reset demo" button.
- **Demo script page** (`/demo`): the six steps from BUILD_PACK section 10 as a checklist with deep links.
- **Polish**: loading skeletons, error and empty states on every screen, toasts, 404, offline state. Page transitions on every route. Verify the full five-minute flow at 390px. Lighthouse performance 85 or higher on mobile for the landing page (lazy-load heavy sections, preload fonts, compress images, no layout shift).
- **Audit**: reduced-motion mode full pass, keyboard-only pass, contrast pass, a DOM scan test (Playwright or Vitest) that fails if any element on non-admin screens renders a numeric count tied to likes, helped marks, views, streaks, rankings or per-person activity. All demo members labelled.
- Finish with a short checklist of anything not working. **Do not add features.**

---

## Design acceptance checklist
- [ ] Logo mark and wordmark used consistently; brand gradient and ArcField are the signature
- [ ] Primary buttons are ink pills; contrast verified for every text pair
- [ ] Lenis smooth scroll everywhere except chat and inner scroll panels
- [ ] All animation is GSAP, transform and opacity, cleaned up on unmount
- [ ] Reduced-motion mode is complete and usable
- [ ] No counts, badges, streaks, rankings, ratings or follower stats anywhere
- [ ] Every AI message has the lavender style and "AI facilitator" pill
- [ ] Private skip leaves no trace for the group
- [ ] Only shared fields are visible to Circle members
- [ ] Runs fully on the mock layer; all demo data labelled "Demo member"
- [ ] Looks right at 390, 768 and 1440
