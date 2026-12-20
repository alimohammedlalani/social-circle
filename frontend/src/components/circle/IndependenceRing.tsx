import { useEffect, useRef } from 'react';
import { gsap, reducedMotion, EASE } from '../../lib/motion/gsap';

export const LEVEL_LABEL: Record<number, string> = {
  3: 'Active host',
  2: 'Structured guide',
  1: 'Rotation only',
  0: 'Members run it',
};

/**
 * Independence ring: the lavender AI ring shrinks and fades as facilitation falls 3 to 0,
 * while the members' ring grows. Transform and opacity only.
 */
export function IndependenceRing({ level, size = 168, showCaption = true }: { level: number; size?: number; showCaption?: boolean }) {
  const ai = useRef<SVGGElement>(null);
  const members = useRef<SVGGElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const f = level / 3;
    const d = first.current || reducedMotion() ? 0 : 0.9;
    first.current = false;
    if (ai.current) gsap.to(ai.current, { scale: 0.3 + 0.7 * f, opacity: 0.12 + 0.88 * f, duration: d || 0.01, ease: EASE.move, transformOrigin: '50% 50%' });
    if (members.current) gsap.to(members.current, { scale: 1.12 - 0.12 * f, duration: d || 0.01, ease: EASE.move, transformOrigin: '50% 50%' });
  }, [level]);

  const label = LEVEL_LABEL[level] ?? '';
  return (
    <figure className="flex flex-col items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`Independence ring, level ${level} of 3: ${label}`}>
        <g ref={members} style={{ transformOrigin: '100px 100px' }}>
          <circle cx="100" cy="100" r="86" fill="none" stroke="#1B1410" strokeWidth="10" strokeLinecap="round" strokeDasharray="520 60" transform="rotate(-90 100 100)" />
        </g>
        <g ref={ai} style={{ transformOrigin: '100px 100px' }}>
          <circle cx="100" cy="100" r="58" fill="#EDE7FF" stroke="#4B3A9E" strokeWidth="2" />
          <path d="M100 74 l6 18 18 6 -18 6 -6 18 -6 -18 -18 -6 18 -6z" fill="#4B3A9E" />
        </g>
      </svg>
      {showCaption && (
        <figcaption className="text-center text-sm font-semibold" aria-live="polite">
          Facilitation level {level} of 3 · {label}
        </figcaption>
      )}
    </figure>
  );
}

