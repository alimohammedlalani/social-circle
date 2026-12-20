import { useRef, type ReactNode } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger, REDUCED_QUERY, FULL_QUERY } from '../../lib/motion/gsap';

interface ArcFieldProps {
  children?: ReactNode;
  className?: string;
  /** Soft variant has lower contrast arcs (for cards and empty states). */
  variant?: 'hero' | 'soft';
  /** Loop drift. Pauses off-screen and when the tab is hidden. */
  drift?: boolean;
}

const ARCS = [120, 200, 290, 390, 500, 620];

/** Mesh gradient with concentric soft arcs, the product's signature motif. */
export function ArcField({ children, className = '', variant = 'hero', drift = true }: ArcFieldProps) {
  const root = useRef<HTMLDivElement>(null);
  const layer = useRef<SVGGElement>(null);

  useGSAP(
    () => {
      const el = layer.current;
      if (!el || !drift) return;
      const mm = gsap.matchMedia();
      mm.add(FULL_QUERY, () => {
        const tween = gsap.to(el, { x: 24, y: -16, rotate: 2, duration: 45, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% 50%' });
        const pause = () => tween.pause();
        const play = () => tween.play();
        const onVis = () => (document.hidden ? pause() : play());
        document.addEventListener('visibilitychange', onVis);
        const st = ScrollTrigger.create({
          trigger: root.current,
          start: 'top bottom',
          end: 'bottom top',
          onToggle: (self) => (self.isActive ? play() : pause()),
        });
        return () => {
          document.removeEventListener('visibilitychange', onVis);
          st.kill();
          tween.kill();
        };
      });
      mm.add(REDUCED_QUERY, () => {
        gsap.set(el, { x: 0, y: 0, rotate: 0 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [drift] },
  );

  const opacity = variant === 'hero' ? 0.55 : 0.32;

  return (
    <div ref={root} className={`relative overflow-hidden bg-brand-gradient ${className}`}>
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1000 1000">
        <g ref={layer} style={{ transformOrigin: '50% 50%' }} fill="none" stroke="#fff8f2" strokeOpacity={opacity}>
          {ARCS.map((r, i) => (
            <circle key={r} cx={880 - i * 4} cy={1040} r={r} strokeWidth={2 + i * 0.6} />
          ))}
        </g>
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 grain" />
      <div className="relative z-[1] h-full w-full">{children}</div>
    </div>
  );
}
