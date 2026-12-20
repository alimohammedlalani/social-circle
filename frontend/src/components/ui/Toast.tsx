import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { gsap, EASE, reducedMotion } from '../../lib/motion/gsap';
import { useEffect } from 'react';

interface ToastItem {
  id: number;
  title: string;
  tone?: 'info' | 'error';
  action?: { label: string; onClick: () => void };
  duration: number;
}
interface ToastApi {
  push: (t: Omit<ToastItem, 'id' | 'duration'> & { duration?: number }) => void;
}
const ToastCtx = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const remove = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const push: ToastApi['push'] = useCallback(
    (t) => {
      const id = nextId.current++;
      setItems((xs) => [...xs.slice(-2), { ...t, id, duration: t.duration ?? 4000 }]);
    },
    [],
  );
  const api = useMemo(() => ({ push }), [push]);

  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6">
        {items.map((t) => (
          <ToastView key={t.id} item={t} onDone={() => remove(t.id)} />
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

function ToastView({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    gsap.fromTo(el, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: reducedMotion() ? 0.15 : 0.4, ease: EASE.enterSoft });
    const t = window.setTimeout(() => {
      gsap.to(el, { opacity: 0, y: 8, duration: 0.25, ease: 'power2.in', onComplete: onDone });
    }, item.duration);
    return () => window.clearTimeout(t);
  }, [item.duration, onDone]);

  return (
    <div
      ref={ref}
      role={item.tone === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex max-w-md items-center gap-4 rounded-pill px-5 py-3 text-sm shadow-lift ${
        item.tone === 'error' ? 'bg-red-700 text-white' : 'bg-ink text-white'
      }`}
    >
      <span className="flex-1">{item.title}</span>
      {item.action && (
        <button type="button"
          onClick={() => {
            item.action?.onClick();
            onDone();
          }}
          className="min-h-11 rounded-pill px-3 font-semibold text-brand-sun underline-offset-4 hover:underline"
        >
          {item.action.label}
        </button>
      )}
    </div>
  );
}
