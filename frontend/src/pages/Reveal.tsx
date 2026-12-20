import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import { gsap, EASE } from '../lib/motion/gsap';
import { ArcField } from '../components/brand/ArcField';
import { Button, Card, EmptyState } from '../components/ui';
import { MemberCard, type CardMember } from '../components/circle/MemberCard';
import { SplitReveal } from '../lib/motion/SplitReveal';
import { useMagnetic } from '../lib/motion/useMagnetic';
import { actions, useStore } from '../state/store';
import { DEMO_BY_ID } from '../api/mock/fixtures';
import { isDemoMode } from '../api/client';
import { useFormingCircle, useMyCircles } from '../api/queries';

/* Dynamic Circle reveal driven by the actual matcher result and per-member visibility preferences. */
export default function Reveal() {
  const nav = useNavigate();
  const me = useStore((s) => s.me);
  const activeCircleId = useStore((s) => s.activeCircleId);
  const circles = useStore((s) => s.circles);
  const matchResult = useStore((s) => s.matchResult);
  const formingQuery = useFormingCircle();
  const myCirclesQuery = useMyCircles();
  const root = useRef<HTMLDivElement>(null);
  const enter = useMagnetic<HTMLButtonElement>(0.25);
  const [skipped, setSkipped] = useState(false);

  const liveCircle = !isDemoMode ? myCirclesQuery.data?.[0] : undefined;
  const liveForming = !isDemoMode ? formingQuery.data : undefined;

  const circle = liveCircle
    ? {
        id: liveCircle.id,
        name: liveCircle.name,
        memberIds: liveCircle.members.map((m) => m.user_id),
        sharedInterests: liveCircle.shared_interests,
        explanation: liveCircle.brief_text ?? 'Matched from real shared interests and availability.',
        status: liveCircle.status as 'forming' | 'ready' | 'active' | 'ended',
        scheduleLabel: liveCircle.start_at ? new Date(liveCircle.start_at).toLocaleString() : 'Scheduled',
        createdAt: Date.now(),
      }
    : activeCircleId
      ? circles[activeCircleId]
      : undefined;
  const memberIds = circle?.memberIds ?? matchResult?.members ?? [];
  const sharedInterests = circle?.sharedInterests ?? matchResult?.sharedInterests ?? [];
  const isReady = !!circle && circle.status !== 'ended' && memberIds.length > 0;

  const missingProfileFields = [
    !me.goal && 'connection intention',
    !me.language && 'language',
    !me.yearBand && 'academic year',
    me.availability.length === 0 && 'availability',
  ].filter(Boolean) as string[];

  const members: CardMember[] = liveCircle
    ? liveCircle.members.map((m) => {
        const s = m.shared ?? {};
        const interests = Array.isArray(s.interests) ? (s.interests as string[]).slice(0, 3) : [];
        return {
          id: m.user_id,
          firstName: m.first_name || 'Member',
          college: typeof s.college === 'string' ? s.college : undefined,
          tags: interests,
          isDemo: !!m.is_demo,
          extra: [
            typeof s.goal === 'string' && s.goal ? `Goal: ${s.goal}` : '',
            typeof s.year_band === 'string' && s.year_band ? `Year: ${s.year_band}` : '',
            typeof s.language === 'string' && s.language ? `Languages: ${s.language}` : '',
          ].filter(Boolean),
        };
      })
    : memberIds.map((id) => {
        if (id === 'me') {
          return {
            id: 'me',
            firstName: me.firstName || 'You',
            college: me.shared.college && me.college ? me.college : undefined,
            tags: me.shared.interests ? me.interests.slice(0, 3) : [],
            isDemo: false,
            extra: [
              me.shared.goal && me.goal ? `Goal: ${me.goal}` : '',
              me.shared.yearBand && me.yearBand ? `Year: ${me.yearBand}` : '',
            ].filter(Boolean),
          };
        }
        const m = DEMO_BY_ID[id];
        if (!m) {
          return { id, firstName: 'Member', tags: [], isDemo: true };
        }
        // Strict per-member privacy: each member's own sharing settings govern what is displayed.
        const ms = m.shared ?? {};
        return {
          id: m.id,
          firstName: m.firstName,
          college: ms.college ? m.college : undefined,
          tags: ms.interests ? m.interests.slice(0, 3) : [],
          isDemo: m.isDemo,
          extra: [
            ms.goal && m.goal ? `Goal: ${m.goal}` : '',
            ms.yearBand && m.yearBand ? `Year: ${m.yearBand}` : '',
            ms.language && m.language ? `Languages: ${m.language}` : '',
          ].filter(Boolean),
        };
      });

  useGSAP(
    () => {
      if (!isReady || skipped) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: EASE.enter } });
        tl.from('.reveal-notice', { y: -36, opacity: 0, duration: 0.6 }, 0)
          .from('.slot-avatar', { y: 24, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.25)
          .from('.member-card', { y: 28, opacity: 0, stagger: 0.08, duration: 0.5 }, 0.8)
          .from('.brief-card', { y: 20, opacity: 0, duration: 0.5 }, 1.2);
        return () => tl.kill();
      });
      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.fromTo(root.current, { opacity: 0 }, { opacity: 1, duration: 0.15 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [isReady, skipped] },
  );

  // Forming / unavailable state: never fabricate members or redirect into a hardcoded Circle.
  if (!isReady) {
    return (
      <ArcField className="min-h-dvh" variant="soft" drift={false}>
        <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 px-5 py-12">
          <Card className="grid gap-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Social Circle status</p>
              <h1 className="mt-2 font-display text-display-md font-bold">Your Circle is still forming</h1>
              <p className="mt-2 text-sm text-muted">
                {liveForming
                  ? `${liveForming.slots_joined} of ${liveForming.target_size} joined. Starts ${new Date(liveForming.start_at).toLocaleString()}.`
                  : matchResult?.explanation || 'We form small groups deterministically when compatible students share interests, intentions, language, and availability.'}
              </p>
            </div>

            {missingProfileFields.length > 0 && (
              <div className="rounded-2xl bg-tint-cream p-4 text-sm">
                <p className="font-semibold">Complete these fields to join matching:</p>
                <p className="mt-1 text-ink/80">{missingProfileFields.join(', ')}.</p>
                <Link to="/onboarding" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                  Update profile answers
                </Link>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => {
                  actions.runMatching();
                }}
              >
                Check for a match
              </Button>
              <Link to="/communities" className="inline-flex min-h-11 items-center rounded-pill border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-tint-cream">
                Explore communities
              </Link>
            </div>
          </Card>

          <EmptyState
            title="No fake seats or placeholders"
            body="We only open a Circle room once a real compatible group is formed."
          />
        </main>
      </ArcField>
    );
  }

  const targetSize = 6;
  const slots = Array.from({ length: targetSize });
  const filled = members.length;
  const openSeats = Math.max(0, targetSize - filled);

  return (
    <div ref={root}>
      <ArcField className="min-h-dvh rounded-none" variant="soft" drift>
        <main className="mx-auto grid max-w-4xl gap-8 px-5 pb-20 pt-6 md:px-8">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-ink">{circle.name}</span>
            <button
              type="button"
              onClick={() => {
                setSkipped(true);
                nav(`/circle/${circle.id}`);
              }}
              className="min-h-11 rounded-pill bg-surface/80 px-5 text-sm font-semibold text-ink shadow-soft"
            >
              Skip intro
            </button>
          </div>

          <div className="reveal-notice mx-auto w-full max-w-md rounded-card border border-white/60 bg-white/80 p-5 shadow-lift backdrop-blur" role="status">
            <p className="text-sm font-semibold">{circle.status === 'active' ? 'Your Circle is active' : 'Your Circle is ready'}</p>
            <p className="mt-1 text-base">
              {filled} of {targetSize} seats filled{openSeats > 0 ? ` (${openSeats} open)` : ''}. Schedule: {circle.scheduleLabel}.
            </p>
          </div>

          {/* Ring of seats */}
          <div className="relative mx-auto grid h-72 w-72 place-items-center" aria-label="Circle seats">
            <div className="absolute inset-4 rounded-full border border-dashed border-ink/20" />
            {slots.map((_, i) => {
              const a = (i / targetSize) * Math.PI * 2 - Math.PI / 2;
              const x = Math.cos(a) * 116;
              const y = Math.sin(a) * 116;
              const member = members[i];
              return member ? (
                <div
                  key={member.id}
                  title={member.firstName}
                  className="slot-avatar absolute grid h-14 w-14 place-items-center rounded-full border-2 border-white bg-surface font-display text-lg font-bold shadow-soft"
                  style={{ left: `calc(50% + ${x}px - 28px)`, top: `calc(50% + ${y}px - 28px)` }}
                >
                  {member.firstName.charAt(0)}
                </div>
              ) : (
                <div
                  key={`empty-${i}`}
                  className="absolute grid h-14 w-14 place-items-center rounded-full border-2 border-dashed border-ink/40 bg-white/30"
                  style={{ left: `calc(50% + ${x}px - 28px)`, top: `calc(50% + ${y}px - 28px)` }}
                  aria-label="Open seat"
                >
                  <span className="sr-only">Open seat</span>
                </div>
              );
            })}
            <span className="sr-only">{filled} of {targetSize} seats filled</span>
          </div>

          {/* Member cards */}
          <section aria-labelledby="members-h" className="grid gap-4 md:grid-cols-2">
            <h2 id="members-h" className="sr-only">Your Circle members</h2>
            {members.map((m, i) => (
              <div key={m.id} className="member-card">
                {m.id === 'me' && <span className="sr-only">You. </span>}
                <MemberCard m={m} variant={i % 2 ? 'gradient' : 'white'} />
              </div>
            ))}
          </section>

          {/* Common-ground brief (real overlaps only) */}
          <section className="brief-card rounded-card bg-surface p-6 shadow-soft md:p-8" aria-labelledby="brief-h">
            <SplitReveal as="h2" id="brief-h" type="words" className="text-2xl font-bold" delay={0.1}>
              Common ground to start with
            </SplitReveal>
            {sharedInterests.length > 0 ? (
              <ul className="mt-4 grid list-disc gap-2 pl-5">
                {sharedInterests.map((b) => (
                  <li key={b}>Members share an interest in {b}.</li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted">No shared interest overlap is available yet. Start with a casual intro when you enter.</p>
            )}
            <p className="mt-4 text-sm text-muted">{circle.explanation}</p>
            <div className="mt-5 rounded-2xl bg-tint-mint p-4">
              <p className="text-sm font-semibold">Suggested first activity</p>
              <p className="text-sm">Share one thing you are into this month, then ask a question about someone else’s answer.</p>
            </div>
          </section>

          <div className="grid gap-4 text-center">
            <p className="text-sm text-muted">Schedule: {circle.scheduleLabel}</p>
            <div className="flex justify-center">
              <Button ref={enter} magnetic onClick={() => nav(`/circle/${circle.id}`)} className="min-h-14 px-10 text-lg">
                Enter {circle.name}
              </Button>
            </div>
          </div>
        </main>
      </ArcField>
    </div>
  );
}
