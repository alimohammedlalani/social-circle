import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Flip, reducedMotion } from '../../lib/motion/gsap';

interface TabsProps {
  tabs: { id: string; label: string }[];
  active: string;
  onChange: (id: string) => void;
  label: string;
}

/** Tab list whose underline pill slides between tabs with GSAP Flip and supports keyboard arrows/Home/End. */
export function Tabs({ tabs, active, onChange, label }: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  useLayoutEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    const target = list?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!pill || !target) return;
    if (!ready.current) {
      Flip.fit(pill, target, { duration: 0 });
      ready.current = true;
      return;
    }
    const state = Flip.getState(pill);
    Flip.fit(pill, target, { duration: reducedMotion() ? 0.15 : 0.4, ease: 'power3.inOut' });
    Flip.from(state, { duration: reducedMotion() ? 0.15 : 0.4, ease: 'power3.inOut', absolute: true, scale: false, nested: true });
  }, [active]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = tabs[nextIdx];
      onChange(target.id);
      listRef.current?.querySelector<HTMLElement>(`[data-tab="${target.id}"]`)?.focus();
    }
  };

  return (
    <div role="tablist" aria-label={label} ref={listRef} className="relative inline-flex max-w-full flex-wrap gap-1 rounded-pill bg-surface p-1 shadow-soft">
      <div ref={pillRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-[calc(100%-8px)] translate-y-1 rounded-pill bg-ink" />
      {tabs.map((t, i) => (
        <button
          type="button"
          key={t.id}
          role="tab"
          data-tab={t.id}
          tabIndex={active === t.id ? 0 : -1}
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => onKeyDown(e, i)}
          className={`relative z-[1] min-h-11 rounded-pill px-5 text-sm font-semibold transition-colors ${active === t.id ? 'text-white' : 'text-ink hover:text-ink'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
