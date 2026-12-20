import { reducedMotion, gsap } from '../../lib/motion/gsap';
import { useEffect, useRef } from 'react';

export interface DockItem<T extends string> {
  id: T;
  label: string;
}

/** Floating dock for the Circle room (mobile). Active tab is a white pill that slides between items. */
export function FloatingDock<T extends string>({ items, active, onChange }: { items: DockItem<T>[]; active: T; onChange: (id: T) => void }) {
  const pill = useRef<HTMLDivElement>(null);
  const idx = items.findIndex((i) => i.id === active);

  useEffect(() => {
    const el = pill.current;
    if (!el) return;
    gsap.to(el, { xPercent: idx * 100, duration: reducedMotion() ? 0.15 : 0.5, ease: 'power3.inOut' });
  }, [idx]);

  return (
    <nav aria-label="Circle sections" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-sm md:hidden">
      <div className="relative grid w-full rounded-pill bg-ink/90 p-1.5 shadow-lift backdrop-blur" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
        <div ref={pill} aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 top-1.5 rounded-pill bg-white" style={{ width: `calc((100% - 12px) / ${items.length})` }} />
        {items.map((i) => (
          <button type="button"
            key={i.id}
            onClick={() => onChange(i.id)}
            aria-pressed={active === i.id}
            className={`relative z-[1] min-h-11 rounded-pill text-sm font-semibold ${active === i.id ? 'text-ink' : 'text-white/85'}`}
          >
            {i.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
