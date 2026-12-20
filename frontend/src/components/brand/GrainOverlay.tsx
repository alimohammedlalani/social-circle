/** Decorative grain. Use `.grain` on a gradient surface; this is a standalone layer for full-bleed use. */
export function GrainOverlay() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] grain opacity-100" />;
}
