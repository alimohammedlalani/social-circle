import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { gsap, EASE, reducedMotion } from '../../lib/motion/gsap';
import { useLenisLock } from '../../lib/motion/lenis';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Bottom sheet on mobile, centred dialog on desktop by default. */
  sheet?: boolean;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, description, children, sheet = false }: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  useLenisLock(open);

  useLayoutEffect(() => {
    if (!open || !panel.current || !backdrop.current) return;
    const d = reducedMotion() ? 0.15 : 0.35;
    const t1 = gsap.fromTo(backdrop.current, { opacity: 0 }, { opacity: 1, duration: d });
    const t2 = gsap.fromTo(panel.current, { opacity: 0, y: reducedMotion() ? 0 : 28 }, { opacity: 1, y: 0, duration: d, ease: EASE.enter });
    return () => {
      t1.kill();
      t2.kill();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const first = panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (items.length === 0) return;
        const head = items[0];
        const tail = items[items.length - 1];
        if (e.shiftKey && document.activeElement === head) {
          e.preventDefault();
          tail.focus();
        } else if (!e.shiftKey && document.activeElement === tail) {
          e.preventDefault();
          head.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className={`fixed inset-0 z-[60] flex justify-center ${sheet ? 'items-end md:items-center md:p-6' : 'items-center p-4 md:p-6'}`}>
      <div ref={backdrop} className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        data-lenis-prevent
        className={`relative max-h-[90dvh] w-full overflow-y-auto overscroll-contain bg-surface p-6 shadow-lift md:max-w-lg ${
          sheet ? 'rounded-t-card pb-[max(1.5rem,env(safe-area-inset-bottom))] md:rounded-card md:pb-6' : 'rounded-card'
        }`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-xl font-bold">
              {title}
            </h2>
            {description && <p id={descId} className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="min-h-11 min-w-11 shrink-0 rounded-pill px-3 text-sm font-semibold text-muted hover:text-ink" aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
