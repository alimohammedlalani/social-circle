import { useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import { gsap, EASE, reducedMotion } from '../lib/motion/gsap';
import { AppShell } from '../components/layout/AppShell';
import { ArcField } from '../components/brand/ArcField';
import { Logomark } from '../components/brand/Logomark';
import { Button, Card, Input, useToast } from '../components/ui';
import { actions, useStore } from '../state/store';
import { isDemoMode } from '../api/client';
import { useCircleMutations } from '../api/queries';

const OPTIONS: { id: 'continue' | 'change_focus' | 'new_circle' | 'end'; label: string; body: string }[] = [
  { id: 'continue', label: 'Continue', body: 'Keep this Circle active with members leading the conversations.' },
  { id: 'change_focus', label: 'Change focus', body: 'Keep the same members and choose a new shared focus topic.' },
  { id: 'new_circle', label: 'New Circle', body: 'Close this Circle and start a new matching request.' },
  { id: 'end', label: 'End', body: 'Close this Circle now. It ends gently, and you can return any time.' },
];

/** Week-5 continuation decision with real Circle lifecycle transitions. */
export default function Continuation() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const circles = useStore((s) => s.circles);
  const choice = useStore((s) => s.continuation);
  const circleMutations = useCircleMutations(id);
  const circle = circles[id];
  const [closing, setClosing] = useState(false);
  const [focusTopic, setFocusTopic] = useState(circle?.focusTopic ?? '');
  const [showFocusInput, setShowFocusInput] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!closing) return;
      if (reducedMotion()) {
        if (root.current?.querySelector('.closing-text')) {
          gsap.fromTo('.closing-text', { opacity: 0 }, { opacity: 1, duration: 0.15 });
        }
        return;
      }
      const tl = gsap.timeline()
        .fromTo('.closing-text', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: EASE.enterSoft });
      return () => {
        tl.kill();
      };
    },
    { scope: root, dependencies: [closing] },
  );

  const circleName = circle?.name ?? 'This Circle';

  const pick = (o: (typeof OPTIONS)[number]) => {
    if (o.id === 'change_focus') {
      setShowFocusInput(true);
      return;
    }
    if (!isDemoMode && id) {
      circleMutations.continuation.mutate(o.id === 'continue', {
        onError: (err) => toast.push({ title: err.message, tone: 'error' }),
      });
    }
    actions.setContinuation(o.id);
    if (o.id === 'end') {
      setClosing(true);
      return;
    }
    if (o.id === 'new_circle') {
      toast.push({ title: 'Started a new Circle request. Matching will run when ready.' });
      nav('/circle/reveal');
      return;
    }
    toast.push({ title: `${circleName} continues as active.` });
    nav(`/circle/${id}`);
  };

  const confirmFocus = () => {
    const clean = focusTopic.trim();
    if (!clean) return;
    actions.setContinuation('change_focus', clean);
    setShowFocusInput(false);
    toast.push({ title: `Focus updated to "${clean}".` });
    nav(`/circle/${id}`);
  };

  if (closing) {
    return (
      <ArcField className="min-h-dvh" variant="soft" drift={false}>
        <div ref={root} className="mx-auto grid min-h-dvh max-w-md place-items-center gap-6 px-6 text-center">
          <Logomark className="h-20 w-auto text-ink" />
          <div className="closing-text grid gap-3">
            <h1 className="text-3xl font-bold">{circleName} is closed.</h1>
            <p className="text-base">Thank you for showing up. Your private notes remain yours, and you can explore communities or start a new Circle any time.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Link to="/communities" className="inline-flex min-h-11 items-center justify-center rounded-pill bg-ink px-6 font-semibold text-white">
                Explore communities
              </Link>
              <Link to="/circle/reveal" className="inline-flex min-h-11 items-center justify-center rounded-pill border border-line bg-surface px-6 font-semibold text-ink">
                Circle status
              </Link>
            </div>
          </div>
        </div>
      </ArcField>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto grid max-w-3xl gap-6" ref={root}>
        <div>
          <p className="text-sm font-semibold text-muted">Week 5 · {circleName}</p>
          <h1 className="font-display text-display-md font-bold">What would you like next?</h1>
          <p className="mt-2 text-muted">Any choice is fine. Each option immediately updates your Circle state.</p>
        </div>

        <ul className="grid gap-4 md:grid-cols-2">
          {OPTIONS.map((o) => (
            <li key={o.id}>
              <Card className="grid h-full gap-3" tint={o.id === 'end' ? 'peach' : 'surface'}>
                <h2 className="text-xl font-bold">{o.label}</h2>
                <p className="text-sm text-ink/80">{o.body}</p>
                <Button variant={o.id === 'continue' ? 'ink' : 'ghost'} onClick={() => pick(o)} className="mt-auto justify-self-start">
                  Choose {o.label.toLowerCase()}
                </Button>
              </Card>
            </li>
          ))}
        </ul>

        {showFocusInput && (
          <Card tint="cream" className="grid gap-3">
            <h2 className="text-base font-bold">Pick a new focus topic</h2>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={focusTopic}
                onChange={(e) => setFocusTopic(e.target.value)}
                placeholder="For example: weekend sketching"
                aria-label="New focus topic"
              />
              <Button disabled={!focusTopic.trim()} onClick={confirmFocus}>Save focus</Button>
              <Button variant="ghost" onClick={() => setShowFocusInput(false)}>Cancel</Button>
            </div>
          </Card>
        )}

        {choice && (
          <p className="text-sm text-muted" role="status">
            Last choice recorded: {choice.replace('_', ' ')}.
          </p>
        )}
      </div>
    </AppShell>
  );
}
