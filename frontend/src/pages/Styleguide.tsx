import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logomark } from '../components/brand/Logomark';
import { Wordmark } from '../components/brand/Wordmark';
import { ArcField } from '../components/brand/ArcField';
import { AiPill, Avatar, Button, Card, Chip, DemoTag, EmptyState, Modal, Pill, ProgressBar, Skeleton, Tabs, Toggle, useToast } from '../components/ui';
import { Reveal } from '../lib/motion/Reveal';
import { SplitReveal } from '../lib/motion/SplitReveal';
import { Stagger } from '../lib/motion/Stagger';
import { useMagnetic } from '../lib/motion/useMagnetic';
import { useParallax } from '../lib/motion/useParallax';
import { IndependenceRing } from '../components/circle/IndependenceRing';
import { MemberCard } from '../components/circle/MemberCard';
import { BottomNav } from '../components/layout/BottomNav';

/* WCAG contrast ratio between two hex colours. */
function lum(hex: string): number {
  const c = hex.replace('#', '').match(/.{2}/g)!.map((h) => parseInt(h, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const PAIRS: [string, string, string, string][] = [
  ['Ink on bg', '#1B1410', '#FFF8F2', 'Body text'],
  ['Muted on bg', '#6F645C', '#FFF8F2', 'Secondary text'],
  ['Muted on surface', '#6F645C', '#FFFFFF', 'Secondary text'],
  ['White on ink', '#FFFFFF', '#1B1410', 'Primary button'],
  ['Ink on brand-orange', '#1B1410', '#F8731F', 'Text on orange'],
  ['Ink on brand-amber', '#1B1410', '#F7A03C', 'Text on gradient'],
  ['AI ink on lavender', '#4B3A9E', '#EDE7FF', 'AI messages'],
  ['Muted on blue tint', '#6F645C', '#E3ECFF', 'Card meta'],
  ['Ink on peach tint', '#1B1410', '#FFE3D3', 'Card text'],
  ['White on brand-orange', '#FFFFFF', '#F8731F', 'Fails 4.5:1, not used for body'],
];

export default function Styleguide() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('a');
  const [on, setOn] = useState(true);
  const mag = useMagnetic<HTMLButtonElement>(0.25);
  const par = useParallax<HTMLDivElement>(0.15);
  const [sel, setSel] = useState<string[]>(['film photography']);

  return (
    <div className="mx-auto grid max-w-5xl gap-12 px-5 py-10 pb-32">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Logomark className="h-10 w-auto" />
          <Wordmark className="text-2xl" />
        </div>
        <div className="flex gap-2">
          <Link to="/" className="min-h-11 inline-flex items-center rounded-pill px-4 text-sm font-semibold underline-offset-4 hover:underline">Landing</Link>
          <span className="min-h-11 inline-flex items-center rounded-pill bg-tint-cream px-4 text-sm font-semibold">Hidden route · /styleguide</span>
        </div>
      </header>

      <section aria-labelledby="sg-colour" className="grid gap-4">
        <h2 id="sg-colour" className="text-2xl font-bold">Colour and contrast</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {PAIRS.map(([label, fg, bg, use]) => {
            const r = contrast(fg, bg);
            const pass = r >= 4.5;
            return (
              <div key={label} className="flex items-center gap-4 rounded-2xl border border-line p-4" style={{ background: bg, color: fg }}>
                <span className="font-semibold">Aa</span>
                <span className="flex-1 text-sm">{label} · {use}</span>
                <span className="rounded-pill bg-white px-2 py-1 text-xs font-semibold text-ink">{r.toFixed(2)}:1 {pass ? 'AA' : 'fails body'}</span>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {[['bg', 'bg-bg'], ['surface', 'bg-surface'], ['ink', 'bg-ink'], ['muted', 'bg-muted'], ['line', 'bg-line'], ['orange', 'bg-brand-orange'], ['amber', 'bg-brand-amber'], ['sun', 'bg-brand-sun'], ['peach', 'bg-brand-peach'], ['rose', 'bg-brand-rose'], ['ai', 'bg-ai'], ['blue', 'bg-tint-blue'], ['cream', 'bg-tint-cream'], ['mint', 'bg-tint-mint'], ['lilac', 'bg-tint-lilac'], ['peach tint', 'bg-tint-peach']].map(([n, c]) => (
            <div key={n} className="grid gap-1 text-xs">
              <span className={`h-12 rounded-2xl border border-line ${c}`} />
              {n}
            </div>
          ))}
          <div className="grid gap-1 text-xs"><span className="h-12 rounded-2xl bg-brand-gradient" />brand gradient</div>
        </div>
      </section>

      <section aria-labelledby="sg-type" className="grid gap-3">
        <h2 id="sg-type" className="text-2xl font-bold">Type</h2>
        <p className="font-display text-[64px] font-bold leading-none tracking-[-0.04em]">Belong in five minutes.</p>
        <p className="text-xl">Body 20 · Inter. Quick start takes about 90 seconds.</p>
        <p className="text-sm text-muted">Small 14 · muted secondary text.</p>
      </section>

      <section aria-labelledby="sg-brand" className="grid gap-4">
        <h2 id="sg-brand" className="text-2xl font-bold">Brand</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <ArcField className="h-64 rounded-card"><div className="grid h-full place-items-center text-ink"><Logomark className="h-16 w-auto" /></div></ArcField>
          <ArcField className="h-64 rounded-card" variant="soft" drift={false}><div className="grid h-full place-items-center"><Wordmark className="text-4xl" /></div></ArcField>
        </div>
      </section>

      <section aria-labelledby="sg-ui" className="grid gap-6">
        <h2 id="sg-ui" className="text-2xl font-bold">Components</h2>
        <div className="flex flex-wrap gap-3">
          <Button ref={mag} magnetic>Ink primary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="gradient">Gradient (24px bold)</Button>
          <Button variant="danger-soft">Soft danger</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {['film photography', 'chess', 'poetry'].map((c) => (
            <Chip key={c} selected={sel.includes(c)} onClick={() => setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))}>{c}</Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <AiPill />
          <DemoTag />
          <Pill>Pill</Pill>
          <Avatar name="Ananya" />
          <Avatar name="Rahul" size={56} />
          <Toggle checked={on} onChange={setOn} label="Demo toggle" />
        </div>
        <div className="grid gap-3">
          <ProgressBar value={60} label="Demo progress" />
          <Skeleton className="h-10 w-2/3" />
        </div>
        <Tabs label="Demo tabs" active={tab} onChange={setTab} tabs={[{ id: 'a', label: 'Threads' }, { id: 'b', label: 'Project board' }]} />
        <div className="flex flex-wrap gap-3">
          <Button variant="ghost" onClick={() => setOpen(true)}>Open modal</Button>
          <Button variant="ghost" onClick={() => toast.push({ title: 'Toast with undo', action: { label: 'Undo', onClick: () => {} }, duration: 5000 })}>Show toast</Button>
        </div>
        <Modal open={open} onClose={() => setOpen(false)} title="Modal">
          <p className="text-sm">Esc closes. Focus returns to the trigger.</p>
        </Modal>
        <EmptyState title="Empty state" body="Warm, short and with a next step." action={<Button variant="ghost">Next step</Button>} />
        <div className="grid gap-4 md:grid-cols-2">
          <MemberCard m={{ id: 'a', firstName: 'Ananya', college: 'Krishna Valley College', tags: ['film photography'], isDemo: true }} variant="white" />
          <MemberCard m={{ id: 'b', firstName: 'Rahul', college: 'Coastal Institute of Technology', tags: ['startups'], isDemo: true, extra: ['Shared: startups'] }} variant="gradient" />
        </div>
        <div className="grid gap-4 md:grid-cols-[auto_1fr] md:items-center">
          <IndependenceRing level={3} size={150} />
          <p className="text-sm text-muted">Independence ring at level 3, showing the lavender AI ring at full size. It is never shown as a score.</p>
        </div>
        <div className="grid gap-2 rounded-card bg-surface p-4">
          <p className="text-sm text-muted">Nav pill: the desktop nav is the sidebar. The mobile pill below slides with Flip; tap a tab to see the active pill move.</p>
          <div className="relative h-20 overflow-hidden rounded-card">
            <div className="absolute inset-x-0 bottom-0"><BottomNav items={[{ to: '/styleguide', label: 'Home', icon: '⌂' }, { to: '/notes', label: 'Notes', icon: '✎' }, { to: '/profile', label: 'Profile', icon: '☺' }]} action={{ to: '/styleguide', label: 'Start a thread' }} /></div>
          </div>
        </div>
      </section>

      <section aria-labelledby="sg-motion" className="grid gap-6">
        <h2 id="sg-motion" className="text-2xl font-bold">Motion primitives</h2>
        <Reveal><Card>Reveal: fades up on enter. Under reduced motion, a 0.15s fade.</Card></Reveal>
        <SplitReveal as="h3" type="words" className="text-2xl font-bold">Split reveal, word by word.</SplitReveal>
        <Stagger className="grid gap-3 md:grid-cols-3" selector=":scope > div">
          <Card tint="blue">Stagger 1</Card>
          <Card tint="cream">Stagger 2</Card>
          <Card tint="mint">Stagger 3</Card>
        </Stagger>
        <div className="relative h-40 overflow-hidden rounded-card bg-tint-lilac">
          <div ref={par} className="absolute inset-x-0 top-1/2 h-24 -translate-y-1/2 rounded-card bg-brand-gradient" />
          <p className="relative z-[1] p-4 text-sm font-semibold">Parallax layer (scrubbed, no-op under reduced motion)</p>
        </div>
      </section>
    </div>
  );
}
