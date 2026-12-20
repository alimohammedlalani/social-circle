import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, EASE, REDUCED_QUERY, FULL_QUERY } from './gsap';

/**
 * Wipe from the ArcField on route change (0.5s total).
 * Returns a ref for the overlay element; run it on pathname change.
 */
export function usePageTransition(pathname: string) {
  const overlay = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useGSAP(
    () => {
      const el = overlay.current;
      if (!el) return;
      if (first.current) {
        first.current = false;
        return;
      }
      const mm = gsap.matchMedia();
      mm.add(FULL_QUERY, () => {
        gsap.fromTo(
          el,
          { clipPath: 'circle(150% at 50% 60%)', opacity: 1 },
          { clipPath: 'circle(0% at 50% 60%)', duration: 0.5, ease: EASE.move },
        );
      });
      mm.add(REDUCED_QUERY, () => {
        gsap.fromTo(el, { opacity: 0.6 }, { opacity: 0, duration: 0.15 });
      });
      return () => mm.revert();
    },
    { dependencies: [pathname], scope: overlay },
  );

  return overlay;
}
