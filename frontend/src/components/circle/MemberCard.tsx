import { useRef, useState, useLayoutEffect } from 'react';
import { Avatar, DemoTag } from '../ui';
import { Flip, reducedMotion } from '../../lib/motion/gsap';

export interface CardMember {
  id: string;
  firstName: string;
  college?: string;
  tags: string[];
  isDemo: boolean;
  extra?: string[];
}

/** Profile-card style member card. Variant alternates white and inverted gradient. Expands with Flip. Shared fields only. */
export function MemberCard({ m, variant, initialOpen = false }: { m: CardMember; variant: 'white' | 'gradient'; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const ref = useRef<HTMLDivElement>(null);
  const prevState = useRef<Flip.FlipState | null>(null);

  const toggle = () => {
    if (ref.current) prevState.current = Flip.getState(ref.current);
    setOpen((o) => !o);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: the open state replays the Flip animation
  useLayoutEffect(() => {
    if (prevState.current && ref.current) {
      Flip.from(prevState.current, { duration: reducedMotion() ? 0.15 : 0.5, ease: 'power3.inOut', absolute: false });
      prevState.current = null;
    }
  }, [open]);

  const grad = variant === 'gradient';
  return (
    <article ref={ref} className={`w-full overflow-hidden rounded-card border border-line/60 shadow-soft ${grad ? 'bg-brand-gradient text-ink' : 'bg-surface text-ink'}`}>
      <div className={`h-12 ${grad ? 'bg-white/20' : 'bg-tint-blue'}`} aria-hidden="true" />
      <div className="-mt-7 flex flex-col gap-3 px-5 pb-5">
        <div className="flex items-end justify-between gap-3">
          <Avatar name={m.firstName} size={56} className="ring-4 ring-surface" />
          {m.isDemo && <DemoTag />}
        </div>
        <div>
          <h3 className="text-lg font-bold">{m.firstName}</h3>
          {m.college && <p className="text-sm">{m.college}</p>}
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Shared tags">
          {m.tags.map((t) => (
            <li key={t} className={`rounded-pill px-3 py-1 text-xs font-medium ${grad ? 'bg-white/70' : 'bg-tint-cream'}`}>
              {t}
            </li>
          ))}
        </ul>
        {open && m.extra && (
          <ul className="flex flex-col gap-1 text-sm">
            {m.extra.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {m.extra && (
          <button type="button" onClick={toggle} aria-expanded={open} className="min-h-11 self-start rounded-pill bg-ink px-5 text-sm font-semibold text-white">
            {open ? 'Show less' : 'More about them'}
          </button>
        )}
      </div>
    </article>
  );
}
