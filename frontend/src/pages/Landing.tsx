import { Link } from 'react-router-dom';
import { Logomark } from '../components/brand/Logomark';
import { Wordmark } from '../components/brand/Wordmark';
import { Reveal } from '../lib/motion/Reveal';
import { isDemoMode } from '../api/client';
import heroImg from '../assets/reference/landing-hero.png';
import techImg from '../assets/reference/landing-tech.png';
import creativeImg from '../assets/reference/landing-creative.png';
import activityImg from '../assets/reference/landing-activity.png';

const INTERESTS = ['Film photography', 'Startups', 'Chess', 'Poetry', 'Coding', 'Indie music', 'Board games', 'Design'];

const STEPS: [string, string][] = [
  ['Weeks 1–2', 'An AI facilitator welcomes the Circle, shares the common-ground brief, and hosts the first structured rounds.'],
  ['Week 3', 'Conversations shift to members. The AI prompts less often and invites member-led rounds.'],
  ['Week 4', 'The AI steps back completely. The group decides what to talk about and do next.'],
  ['Week 5+', 'Members choose together: continue, change focus, start a new Circle, or close with care.'],
];

const DISCUSSIONS = [
  { tag: 'Question', title: 'Best beginner film camera under a student budget?', note: 'Helpful replies stay highlighted only for the person who asked.' },
  { tag: 'Knowledge exchange', title: 'Debugging pandas merges without duplicate rows', note: 'Share tips, ask follow-ups, and send a private thank-you note.' },
  { tag: 'Newcomer prompt', title: 'Introduce yourself in one line about what you are into', note: 'Preview and edit your intro before you post—never automatic.' },
];

const COLLAB_ROLES = [
  { title: 'Project collaborators', body: 'Post what you are making and list the skills you are looking for.' },
  { title: 'Technical teammates', body: 'Connect with students building apps, data tools, and hardware ideas.' },
  { title: 'Creative partners', body: 'Find photographers, writers, designers, and musicians for shared work.' },
  { title: 'Study partners', body: 'Pair up around shared subjects, languages, and weekly availability.' },
];

const PRINCIPLES = [
  'Consent before joining communities or sharing profile fields',
  'Private by default—only approved fields are shown to your Circle or AI',
  'Clear AI facilitator labels; AI never pretends to be a student',
  'Private skip on every activity turn',
  'No popularity scores, leaderboards, or daily streaks',
  'Voice notes are strictly opt-in; text always works',
  'One-step Circle exit with no guilt or forced reason',
  'Human moderation for every safety report',
];

function StartButton({ className = '', label = 'Start your journey' }: { className?: string; label?: string }) {
  return (
    <Link
      to="/login"
      className={`inline-flex min-h-14 items-center gap-2 rounded-pill bg-ink px-8 text-base font-semibold text-white shadow-lift transition-transform hover:-translate-y-0.5 ${className}`}
    >
      {label} <span aria-hidden="true">→</span>
    </Link>
  );
}

export default function Landing() {
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 md:px-10">
        <Link to="/" className="flex items-center gap-2 rounded-pill bg-surface px-3 py-2 shadow-soft">
          <Logomark className="h-6 w-auto" />
          <Wordmark className="text-base" />
        </Link>
        <nav aria-label="Landing navigation" className="flex items-center gap-2 sm:gap-4">
          <a href="#how-it-works" className="hidden min-h-11 items-center rounded-pill px-3 text-sm font-semibold text-ink/80 hover:text-ink sm:inline-flex">
            How it works
          </a>
          <Link to="/communities" className="hidden min-h-11 items-center rounded-pill px-3 text-sm font-semibold text-ink/80 hover:text-ink sm:inline-flex">
            Explore communities
          </Link>
          <Link to="/login" className="inline-flex min-h-11 items-center rounded-pill bg-ink px-5 text-sm font-semibold text-white">
            Start
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section aria-labelledby="hero-h" className="relative overflow-hidden">
        <img src={heroImg} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
        <div className="relative mx-auto flex min-h-[72dvh] max-w-4xl flex-col items-center justify-center px-6 py-20 text-center">
          <Logomark className="mb-6 h-14 w-auto text-white md:h-16" />
          {isDemoMode && (
            <span className="mb-5 rounded-pill bg-white/85 px-4 py-1.5 text-xs font-semibold text-ink">Demo mode · simulated data</span>
          )}
          <h1 id="hero-h" className="font-display text-display-lg font-bold text-ink text-balance">
            Find your people. Start with what you love.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-ink/85 md:text-xl">
            Discover student communities around your interests, take part in real discussions, find collaborators, and build deeper relationships through small Social Circles.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <StartButton />
            <a
              href="#how-it-works"
              className="inline-flex min-h-14 items-center rounded-pill border border-ink/20 bg-white/80 px-7 text-base font-semibold text-ink backdrop-blur transition-colors hover:bg-white"
            >
              How it works
            </a>
          </div>
        </div>
      </section>

      {/* Discover communities */}
      <section id="how-it-works" aria-labelledby="discover-h" className="mx-auto max-w-5xl px-6 py-16 md:py-20">
        <Reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Communities</p>
        </Reveal>
        <div className="mt-4 grid gap-10 md:grid-cols-2 md:items-center">
          <Reveal>
            <h2 id="discover-h" className="font-display text-display-md font-bold text-balance">Discover communities.</h2>
            <p className="mt-4 max-w-md text-muted">
              Browse spaces around topics you care about, search and filter by interest, join only what you choose, or create a new community for your campus.
            </p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Example interests">
              {INTERESTS.map((i) => (
                <li key={i} className="rounded-pill border border-line bg-surface px-4 py-2 text-sm font-medium">
                  {i}
                </li>
              ))}
            </ul>
            <Link to="/communities" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4">
              Explore communities →
            </Link>
          </Reveal>
          <Reveal className="grid gap-4">
            <CommunityPreviewCard title="Startups & Building" body="Projects, feedback and ideas, together." image={techImg} to="/communities/c-build" />
            <CommunityPreviewCard title="Film & Photography" body="Walks, cameras and visual storytelling." image={creativeImg} to="/communities/c-film" />
          </Reveal>
        </div>
      </section>

      {/* Discussions & participation */}
      <section aria-labelledby="discuss-h" className="bg-surface/70">
        <div className="mx-auto max-w-5xl px-6 py-16 md:py-20">
          <Reveal className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Discussions</p>
            <h2 id="discuss-h" className="mt-3 font-display text-display-md font-bold text-balance">Ask, share, and say thanks privately.</h2>
            <p className="mt-4 text-muted">
              Communities are built around honest conversations, not loud feeds. Start a thread, answer a question, and send private thank-you notes to students who helped you.
            </p>
          </Reveal>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {DISCUSSIONS.map((item) => (
              <Reveal key={item.title}>
                <article className="grid h-full gap-2 rounded-card border border-line/60 bg-surface p-5 shadow-soft">
                  <span className="justify-self-start rounded-pill bg-tint-blue px-3 py-1 text-xs font-semibold text-ink">{item.tag}</span>
                  <h3 className="mt-1 text-lg font-bold">{item.title}</h3>
                  <p className="text-sm text-muted">{item.note}</p>
                  <p className="mt-auto pt-2 text-xs text-muted">Illustrative example</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Collaboration */}
      <section aria-labelledby="collab-h" className="mx-auto max-w-5xl px-6 py-16 md:py-20">
        <Reveal className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Collaboration</p>
          <h2 id="collab-h" className="mt-3 font-display text-display-md font-bold text-balance">Find people to build and learn with.</h2>
          <p className="mt-4 text-muted">
            Every community includes a project board so students can find teammates, creative partners, hackathon collaborators, and study buddies.
          </p>
        </Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {COLLAB_ROLES.map((role) => (
            <Reveal key={role.title}>
              <div className="rounded-card border border-line/60 bg-tint-cream/60 p-5 shadow-soft">
                <h3 className="text-lg font-bold">{role.title}</h3>
                <p className="mt-2 text-sm text-ink/80">{role.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Social Circle */}
      <section aria-labelledby="circle-h" className="bg-surface/70">
        <div className="mx-auto grid max-w-5xl gap-10 px-6 py-16 md:grid-cols-2 md:items-center md:py-20">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Social Circles</p>
            <h2 id="circle-h" className="mt-3 font-display text-display-md font-bold text-balance">Communities help you find people. Circles help you build relationships.</h2>
            <p className="mt-4 max-w-md text-muted">
              Small groups—generally targeting six students—formed deterministically around shared interests, compatible intentions, and overlapping availability.
            </p>
          </Reveal>
          <Reveal>
            <div className="rounded-card bg-tint-cream p-6 shadow-soft">
              <span className="rounded-pill bg-tint-peach px-3 py-1 text-xs font-semibold text-ink">Illustrative Circle preview</span>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">How it forms</p>
              <p className="mt-1 font-semibold">Shared interests + compatible goals + overlapping slot</p>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">What you get first</p>
              <p className="mt-1 font-semibold">A common-ground brief and a low-pressure first activity</p>
              <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">Schedule</p>
              <p className="mt-1 font-semibold">Chosen from real overlapping availability when formed</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Shared activities */}
      <section aria-labelledby="activity-h" className="mx-auto max-w-5xl px-6 py-16 md:py-20">
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
          <Reveal>
            <h2 id="activity-h" className="font-display text-display-md font-bold text-balance">Do things together.</h2>
            <p className="mt-4 max-w-md text-muted">
              Structured, optional activities remove awkward silence. Everyone gets a turn, and skipping any turn is private and always okay.
            </p>
          </Reveal>
          <Reveal>
            <article className="overflow-hidden rounded-card bg-surface shadow-soft">
              <img src={activityImg} alt="Example shared activity card" className="h-48 w-full object-cover" />
              <div className="p-6">
                <p className="text-xs font-semibold text-muted">Example activity · Week 1</p>
                <h3 className="mt-1 text-xl font-bold">Reciprocal intro round</h3>
                <p className="mt-2 text-sm text-muted">Share one thing you are into this month, then ask one question about someone else’s answer.</p>
                <p className="mt-3 text-xs font-semibold text-ink/70">Intended outcome: everyone starts from real common ground.</p>
              </div>
            </article>
          </Reveal>
        </div>
      </section>

      {/* AI steps back */}
      <section aria-labelledby="ai-h" className="bg-surface/70">
        <div className="mx-auto grid max-w-5xl gap-10 px-6 py-16 md:grid-cols-2 md:py-20">
          <Reveal>
            <h2 id="ai-h" className="font-display text-display-md font-bold text-balance">The AI steps back.</h2>
            <p className="mt-4 max-w-md text-muted">
              An AI facilitator supports the first few weeks with introductions, structure, and gentle prompts—then steps back so the group becomes independent.
            </p>
          </Reveal>
          <Reveal>
            <ol className="grid gap-6 border-l-2 border-line pl-6">
              {STEPS.map(([label, body]) => (
                <li key={label} className="relative">
                  <span aria-hidden="true" className="absolute -left-[31px] top-1 h-3 w-3 rounded-full bg-ink" />
                  <p className="font-semibold">{label}</p>
                  <p className="mt-1 text-sm text-muted">{body}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* Trust and principles */}
      <section aria-labelledby="trust-h" className="mx-auto max-w-5xl px-6 py-16 md:py-20">
        <Reveal className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">Trust & privacy</p>
          <h2 id="trust-h" className="mt-3 font-display text-display-md font-bold text-balance">Designed for human relationships, not engagement metrics.</h2>
        </Reveal>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {PRINCIPLES.map((p) => (
            <li key={p} className="flex items-start gap-3 rounded-2xl border border-line/60 bg-surface p-4 text-sm">
              <span aria-hidden="true" className="mt-0.5 font-bold text-brand-orange">✓</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Closing */}
      <section aria-labelledby="cta-h" className="relative overflow-hidden px-4 py-20">
        <img src={heroImg} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
        <Reveal className="relative mx-auto flex max-w-2xl flex-col items-center text-center">
          <h2 id="cta-h" className="font-display text-display-md font-bold text-ink text-balance">
            Find your people, join a community, and build real connections.
          </h2>
          <div className="mt-8">
            <StartButton />
          </div>
        </Reveal>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-8 text-sm text-muted">
        <span className="flex items-center gap-2">
          <Logomark className="h-5 w-auto text-ink" /> Social Circles · Prototype with demo data
        </span>
        <nav aria-label="Footer links" className="flex flex-wrap gap-4">
          <Link to="/privacy" className="inline-flex min-h-11 items-center hover:text-ink">Privacy notice</Link>
          {isDemoMode && (
            <>
              <Link to="/demo" className="inline-flex min-h-11 items-center hover:text-ink">Demo script</Link>
              <Link to="/styleguide" className="inline-flex min-h-11 items-center hover:text-ink">Styleguide</Link>
            </>
          )}
        </nav>
      </footer>
    </div>
  );
}

function CommunityPreviewCard({ title, body, image, to }: { title: string; body: string; image: string; to: string }) {
  return (
    <Link to={to} className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-soft transition-transform hover:-translate-y-0.5">
      <img src={image} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
      <span className="grid gap-1">
        <span className="font-bold">{title}</span>
        <span className="text-sm text-muted">{body}</span>
      </span>
      <span aria-hidden="true" className="ml-auto text-xl">→</span>
    </Link>
  );
}
