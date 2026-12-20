import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, REDUCED_QUERY, FULL_QUERY } from './gsap';

/** Scrubbed vertical parallax. `speed` is the travel as a fraction of the element height. No-op under reduced motion. */
export function useParallax<T extends HTMLElement = HTMLDivElement>(speed = 0.15) {
  const ref = useRef<T>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(FULL_QUERY, () => {
        gsap.fromTo(
          el,
          { yPercent: -speed * 50 },
          { yPercent: speed * 50, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } },
        );
      });
      mm.add(REDUCED_QUERY, () => {
        gsap.set(el, { yPercent: 0 });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return ref;
}
