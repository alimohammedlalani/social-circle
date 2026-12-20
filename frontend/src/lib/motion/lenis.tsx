import Lenis from 'lenis';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { gsap, ScrollTrigger, reducedMotion } from './gsap';

const LenisCtx = createContext<Lenis | null>(null);

/**
 * Single Lenis instance driven by the GSAP ticker.
 * Recreated when `enabled` changes; disabled under reduced motion (checked in effect).
 */
export function LenisProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    if (!enabled || reducedMotion()) {
      setLenis(null);
      return;
    }
    const instance = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true });
    const tick = (t: number) => instance.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    instance.on('scroll', ScrollTrigger.update);
    setLenis(instance);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      instance.destroy();
      setLenis(null);
    };
  }, [enabled]);

  return <LenisCtx.Provider value={lenis}>{children}</LenisCtx.Provider>;
}

export function useLenis(): Lenis | null {
  return useContext(LenisCtx);
}

/** Stop smooth scrolling while a modal or drawer is open. */
export function useLenisLock(active: boolean): void {
  const lenis = useLenis();
  useEffect(() => {
    if (!lenis || !active) return;
    lenis.stop();
    return () => lenis.start();
  }, [lenis, active]);
}

/** Smooth scroll to a target (selector or element) with an optional offset. */
export function scrollTo(lenis: Lenis | null, target: string | HTMLElement | number, offset = 0): void {
  if (lenis) {
    lenis.scrollTo(target as never, { offset, duration: 1.1 });
    return;
  }
  if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: reducedMotion() ? 'auto' : 'smooth' });
    return;
  }
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
}
