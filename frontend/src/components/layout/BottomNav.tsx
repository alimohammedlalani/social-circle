import { useLayoutEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Flip, reducedMotion } from '../../lib/motion/gsap';

export interface NavItem {
  to: string;
  label: string;
  icon: string;
  match?: (pathname: string) => boolean;
}

/** Floating pill nav for mobile. Active tab is a white pill that slides with GSAP Flip. Action button renders only when meaningful. */
export function BottomNav({ items, action }: { items: NavItem[]; action?: { to?: string; onClick?: () => void; label: string } }) {
  const { pathname } = useLocation();
  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  const activeIndex = items.findIndex((i) => (i.match ? i.match(pathname) : pathname === i.to || pathname.startsWith(i.to + '/')));

  // biome-ignore lint/correctness/useExhaustiveDependencies: a route change re-runs the pill Flip; pathname is intentional
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const list = listRef.current;
    if (!pill || !list) return;
    const target = list.querySelector<HTMLElement>(`[data-nav="${activeIndex}"]`);
    if (!target) {
      pill.style.opacity = '0';
      return;
    }
    pill.style.opacity = '1';
    if (!ready.current) {
      Flip.fit(pill, target, { duration: 0 });
      ready.current = true;
      return;
    }
    const state = Flip.getState(pill);
    Flip.fit(pill, target, { duration: 0 });
    Flip.from(state, { duration: reducedMotion() ? 0.15 : 0.4, ease: 'power3.inOut', absolute: true });
  }, [activeIndex, pathname]);

  return (
    <nav aria-label="Primary" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-2 md:hidden">
      <div ref={listRef} className="relative flex flex-1 items-center justify-between rounded-pill bg-ink/90 p-1.5 shadow-lift backdrop-blur">
        <div ref={pillRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 rounded-pill bg-white" style={{ opacity: 0 }} />
        {items.map((item, i) => (
          <NavLink
            key={item.label}
            to={item.to}
            data-nav={i}
            aria-current={activeIndex === i ? 'page' : undefined}
            className={`relative z-[1] flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center rounded-pill px-2 text-[11px] font-semibold transition-colors ${activeIndex === i ? 'text-ink' : 'text-white/80'}`}
          >
            <span aria-hidden="true" className="text-base leading-none">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
      {action &&
        (action.onClick ? (
          <button
            type="button"
            onClick={action.onClick}
            aria-label={action.label}
            className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand-gradient text-2xl font-bold text-ink shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span aria-hidden="true">+</span>
          </button>
        ) : action.to ? (
          <Link
            to={action.to}
            aria-label={action.label}
            className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand-gradient text-2xl font-bold text-ink shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span aria-hidden="true">+</span>
          </Link>
        ) : null)}
    </nav>
  );
}
