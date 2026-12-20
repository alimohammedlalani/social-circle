import { useRef, type ElementType, type ReactNode } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap, SplitText, EASE, REDUCED_QUERY, FULL_QUERY } from './gsap';

interface SplitRevealProps {
  children: string;
  id?: string;
  as?: ElementType;
  type?: 'lines' | 'words';
  delay?: number;
  className?: string;
  /** Wrap for extra content (e.g. a subline) rendered after the split text. */
  after?: ReactNode;
}

/** Line or word reveal for headings using SplitText (masked, transform only). */
export function SplitReveal({ children, as = 'h1', id, type = 'lines', delay = 0, className, after }: SplitRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const Tag = as;

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(FULL_QUERY, () => {
        const split = SplitText.create(el, { type, mask: type === 'lines' ? 'lines' : undefined, linesClass: 'split-line' });
        const targets = type === 'lines' ? split.lines : split.words;
        if (targets.length === 0) return () => split.revert();
        gsap.from(targets, { yPercent: 110, opacity: 0, duration: 1, delay, ease: EASE.enter, stagger: 0.09 });
        return () => split.revert();
      });
      mm.add(REDUCED_QUERY, () => {
        gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.15, delay });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <>
      <Tag ref={ref} id={id} className={className}>
        {children}
      </Tag>
      {after}
    </>
  );
}
