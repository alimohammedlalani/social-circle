import { useId, type SVGProps } from 'react';

/**
 * Two interlocking rings, stroke-based, currentColor.
 * Over/under crossing: the right ring passes over the top crossing,
 * the left ring passes over the bottom crossing (masks cut the gaps).
 */
export function Logomark({ title = 'Social Circles', ...props }: SVGProps<SVGSVGElement> & { title?: string }) {
  const uid = useId().replace(/:/g, '');
  const maskA = `mask-a-${uid}`;
  const maskB = `mask-b-${uid}`;
  const clipTop = `clip-top-${uid}`;
  const clipBottom = `clip-bottom-${uid}`;
  const cy = 30;
  const r = 22;
  const top = { x: 45, y: cy - Math.sqrt(r * r - 15 * 15) };
  const bottom = { x: 45, y: cy + Math.sqrt(r * r - 15 * 15) };

  return (
    <svg viewBox="0 0 100 60" role="img" aria-label={title} fill="none" stroke="currentColor" strokeWidth={7} {...props}>
      <title>{title}</title>
      <defs>
        <clipPath id={clipTop}>
          <circle cx={top.x} cy={top.y} r={9} />
        </clipPath>
        <clipPath id={clipBottom}>
          <circle cx={bottom.x} cy={bottom.y} r={9} />
        </clipPath>
        {/* Ring B hidden near the bottom crossing (A over B there) */}
        <mask id={maskB} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="60">
          <rect width="100" height="60" fill="white" />
          <g clipPath={`url(#${clipBottom})`}>
            <circle cx={30} cy={cy} r={r} stroke="black" strokeWidth={12} />
          </g>
        </mask>
        {/* Ring A hidden near the top crossing (B over A there) */}
        <mask id={maskA} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="60">
          <rect width="100" height="60" fill="white" />
          <g clipPath={`url(#${clipTop})`}>
            <circle cx={60} cy={cy} r={r} stroke="black" strokeWidth={12} />
          </g>
        </mask>
      </defs>
      <g className="ring-a" mask={`url(#${maskA})`}>
        <circle cx={30} cy={cy} r={r} pathLength={100} />
      </g>
      <g className="ring-b" mask={`url(#${maskB})`}>
        <circle cx={60} cy={cy} r={r} pathLength={100} />
      </g>
    </svg>
  );
}
