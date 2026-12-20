import { useRef, type ReactNode, type ElementType } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger, EASE, REDUCED_QUERY, FULL_QUERY } from './gsap';

interface StaggerProps {
  children: ReactNode;
  as?: ElementType;
  /** CSS selector of the children to stagger (direct children by default). */
  selector?: string;
  stagger?: number;
  className?: string;
}

/** Staggers its children in on scroll. Stagger 0.06 to 0.1s. */
export function Stagger({ children, as = 'div', selector = ':scope > *', stagger = 0.08, className }: StaggerProps) {
  const ref = useRef<HTMLElement>(null);
  const Tag = as;

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const items = el.querySelectorAll(selector);
      if (items.length === 0) return;
      const trigger = { trigger: el, start: 'top 88%', once: true };
      const mm = gsap.matchMedia();
      mm.add(FULL_QUERY, () => {
        gsap.fromTo(items, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.6, ease: EASE.enter, stagger, scrollTrigger: trigger, clearProps: 'transform' });
      });
      mm.add(REDUCED_QUERY, () => {
        gsap.fromTo(items, { opacity: 0 }, { opacity: 1, duration: 0.15, stagger: 0, scrollTrigger: trigger });
      });
      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}
