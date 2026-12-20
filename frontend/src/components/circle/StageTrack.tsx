import { useLayoutEffect, useRef } from 'react';
import { gsap, reducedMotion, EASE } from '../../lib/motion/gsap';
import { STAGES } from '../../state/store';

/** Six stages. The marker animates only when the whole group advances (clock change), never per person. */
export function StageTrack({ index }: { index: number }) {
  const marker = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    const el = marker.current;
    const target = list.current?.querySelector<HTMLElement>(`[data-stage="${index}"]`);
    if (!el || !target) return;
    const y = target.offsetTop;
    if (!mounted.current) {
      gsap.set(el, { y });
      mounted.current = true;
      return;
    }
    gsap.to(el, { y, duration: reducedMotion() ? 0.15 : 0.9, ease: EASE.move });
  }, [index]);

  return (
    <section aria-labelledby="stage-h" className="relative">
      <h3 id="stage-h" className="mb-3 text-sm font-semibold text-muted">Stage</h3>
      <ol ref={list} className="relative flex flex-col gap-1 pl-6">
        <div ref={marker} aria-hidden="true" className="absolute left-0 top-0 h-11 w-1.5 rounded-pill bg-ink" />
        {STAGES.map((name, i) => (
          <li key={name} data-stage={i} className={`flex min-h-11 items-center text-sm ${i === index ? 'font-bold text-ink' : i < index ? 'text-ink' : 'text-muted'}`} aria-current={i === index ? 'step' : undefined}>
            <span className="flex-1">{name}</span>
            {i < index && <span aria-hidden="true" className="text-muted">✓</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
