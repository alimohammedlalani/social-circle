import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '../components/layout/AppShell';
import { Button, Card, DemoTag, EmptyState, useToast } from '../components/ui';
import { CIRCLE_ID } from '../api/mock/fixtures';
import { api, isDemoMode } from '../api/client';
import { actions } from '../state/store';
import { Reveal } from '../lib/motion/Reveal';

const STEPS = [
  { t: 'New student registers, completes onboarding with top chips, and sees 4 of 6 joined on the forming screen.', to: '/login', label: 'Register as new student' },
  { t: 'Admin runs matching and forms the Circle; common-ground brief shows only shared fields.', to: '/circle/reveal', label: 'Open Circle reveal' },
  { t: 'Open Circle A (Week 1) with Meera and Imran chatting while the AI hosts the intro round.', to: `/circle/${CIRCLE_ID}`, label: 'Open Circle' },
  { t: 'Advance the demo clock to week 4: AI withdraws from level 3 to 0 and member-led activities unlock.', to: '/admin', label: 'Open Admin clock' },
  { t: 'Open Circle B (Week 3) as Sneha to see 25+ messages, voice unlock, and a member-led activity.', to: `/circle/${CIRCLE_ID}`, label: 'Open Circle B' },
  { t: 'Report a demo message, resolve it in the moderator queue, and verify privacy guarantees.', to: '/admin', label: 'Moderation queue' },
];

const PERSONAS = [
  { id: 'meera', name: 'Meera', detail: 'Circle A · Week 1 (active host, level 3)' },
  { id: 'imran', name: 'Imran', detail: 'Circle A · Week 1 (second browser window)' },
  { id: 'sneha', name: 'Sneha', detail: 'Circle B · Week 3 (AI withdrawing, level 1)' },
] as const;

export default function DemoScript() {
  const nav = useNavigate();
  const toast = useToast();
  const [done, setDone] = useState<boolean[]>(STEPS.map(() => false));
  const [signingIn, setSigningIn] = useState<string | null>(null);

  const configQuery = useQuery({
    queryKey: ['demo-config'],
    queryFn: () => api<{ demo_public: boolean }>('/auth/demo-config'),
    enabled: !isDemoMode,
    retry: false,
  });

  const enabled = isDemoMode || !!configQuery.data?.demo_public;

  if (!isDemoMode && configQuery.isLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted">Loading demo configuration…</p>
      </AppShell>
    );
  }

  if (!enabled) {
    return (
      <AppShell>
        <EmptyState
          title="Demo page is disabled"
          body="Public demo sign-in is turned off in this environment (DEMO_PUBLIC=false)."
          action={<Link to="/" className="inline-flex min-h-11 items-center font-semibold underline">Back to home</Link>}
        />
      </AppShell>
    );
  }

  const signInAs = async (persona: (typeof PERSONAS)[number]) => {
    setSigningIn(persona.id);
    try {
      if (isDemoMode) {
        actions.demoSignIn(persona.name, true, false);
        nav('/communities');
        return;
      }
      await api('/auth/demo-login', {
        method: 'POST',
        body: JSON.stringify({ persona: persona.id }),
      });
      const me = await api<{ user: { id: string; display_name: string }; profile: { goal: string } | null }>('/me');
      actions.signIn(me.user.display_name || persona.name, me.user.id, {
        onboarded: true,
        moderator: false,
      });
      const myCircles = await api<{ id: string }[]>('/circles/me');
      toast.push({ title: `Signed in as ${persona.name}.` });
      nav(myCircles[0] ? `/circle/${myCircles[0].id}` : '/communities');
    } catch (err) {
      toast.push({ title: err instanceof Error ? err.message : 'Demo login failed.', tone: 'error' });
    } finally {
      setSigningIn(null);
    }
  };

  return (
    <AppShell>
      <Reveal className="mb-6 grid gap-3">
        <div className="rounded-2xl border border-line bg-tint-cream px-4 py-3 text-sm font-semibold">
          Demo members are simulated and labelled. <DemoTag />
        </div>
        <h1 className="font-display text-display-md font-bold">3-minute demo script</h1>
        <p className="max-w-2xl text-muted">
          Sign in as a seeded persona below, or{' '}
          <Link to="/login" className="font-semibold text-ink underline underline-offset-4">
            register as a new student to see the five-minute onboarding
          </Link>.
        </p>
      </Reveal>

      <Card tint="blue" className="mb-6 grid gap-3">
        <h2 className="text-base font-bold">Sign in as a demo persona</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {PERSONAS.map((p) => (
            <Button
              key={p.id}
              variant="ghost"
              disabled={signingIn !== null}
              onClick={() => void signInAs(p)}
              className="flex h-auto flex-col items-start gap-1 rounded-2xl p-4 text-left"
            >
              <span className="font-bold">Sign in as {p.name}</span>
              <span className="text-xs font-normal text-muted">{p.detail}</span>
            </Button>
          ))}
        </div>
      </Card>

      <ol className="grid gap-4">
        {STEPS.map((s, i) => (
          <li key={s.t}>
            <Card className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <label className="flex min-h-11 items-start gap-3">
                <input
                  type="checkbox"
                  checked={done[i]}
                  onChange={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
                  className="mt-1 h-5 w-5 accent-ink"
                />
                <span>
                  <span className="block text-xs font-semibold text-muted">Step {i + 1}</span>
                  <span className="text-base">{s.t}</span>
                </span>
              </label>
              <Link
                to={s.to}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-pill bg-ink px-5 text-sm font-semibold text-white"
              >
                {s.label}
              </Link>
            </Card>
          </li>
        ))}
      </ol>
    </AppShell>
  );
}
