import { useRef, type ReactNode, type ElementType, type CSSProperties } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, EASE, REDUCED_QUERY, FULL_QUERY } from './gsap';

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  delay?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  /** When false, the element animates on mount instead of on scroll. */
  onScroll?: boolean;
}

/** Fade-up on enter. Opacity-only 0.15s fade under reduced motion. */
export function Reveal({ children, as = 'div', delay = 0, y = 24, className, style, onScroll = true }: RevealProps) {
  const ref = useRef<HTMLElement>(null);
  const Tag = as;

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const trigger = onScroll ? { trigger: el, start: 'top 88%', once: true } : undefined;
      const mm = gsap.matchMedia();
      mm.add(FULL_QUERY, () => {
        gsap.fromTo(
          el,
          { opacity: 0, y },
          { opacity: 1, y: 0, duration: 0.7, delay, ease: EASE.enter, scrollTrigger: trigger, clearProps: 'transform' },
        );
      });
      mm.add(REDUCED_QUERY, () => {
        gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.15, delay, scrollTrigger: trigger });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} className={className} style={style}>
      {children}
    </Tag>
  );
}
