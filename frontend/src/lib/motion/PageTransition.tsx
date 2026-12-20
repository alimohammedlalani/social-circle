import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { usePageTransition } from './usePageTransition';

/** Keyed page wrapper plus the ArcField wipe overlay. */
export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const overlay = usePageTransition(pathname);
  return (
    <>
      <div
        ref={overlay}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[80] bg-brand-gradient"
        style={{ clipPath: 'circle(0% at 50% 60%)' }}
      />
      <div key={pathname}>{children}</div>
    </>
  );
}
