import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, type InputHTMLAttributes } from 'react';
import { useMagnetic } from '../../lib/motion/useMagnetic';

/* ---------- Button: ink pill (primary), ghost, gradient (24px+ text only) ---------- */
type ButtonVariant = 'ink' | 'ghost' | 'gradient' | 'danger-soft';
const btnBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-pill px-6 py-3 text-base font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';
const btnVariants: Record<ButtonVariant, string> = {
  ink: 'bg-ink text-white hover:bg-[#2c211b]',
  ghost: 'bg-surface text-ink border border-line hover:bg-tint-cream',
  gradient: 'bg-brand-gradient text-ink font-bold hover:brightness-105',
  'danger-soft': 'bg-tint-peach text-ink border border-line hover:brightness-95',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  magnetic?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'ink', magnetic = false, className = '', children, ...rest }, fwd) {
  const mag = useMagnetic<HTMLButtonElement>(0.25);
  const ref = magnetic ? mag : null;
  return (
    <button type="button"
      ref={(node) => {
        if (typeof fwd === 'function') fwd(node);
        else if (fwd) fwd.current = node;
        if (ref) (ref as { current: HTMLButtonElement | null }).current = node;
      }}
      className={`${btnBase} ${btnVariants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ---------- Chip: toggle with aria-pressed ---------- */
export function Chip({ selected = false, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-4 py-2 text-sm font-medium transition-colors duration-200 ${
        selected ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-tint-cream'
      } ${className}`}
      {...rest}
    >
      {selected && <span aria-hidden="true">✓</span>}
      {children}
    </button>
  );
}

/* ---------- Pill tags: AI facilitator, Demo member, neutral ---------- */
export function SparkIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z" />
    </svg>
  );
}

export function AiPill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-pill bg-ai px-2.5 py-1 text-xs font-semibold text-ai-ink">
      <SparkIcon />
      AI facilitator
    </span>
  );
}

export function DemoTag() {
  return <span className="inline-flex items-center rounded-pill border border-line bg-bg px-2 py-0.5 text-xs font-medium text-muted">Demo member</span>;
}

export function Pill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-pill bg-tint-blue px-2.5 py-1 text-xs font-medium text-ink ${className}`}>{children}</span>;
}

/* ---------- Card ---------- */
type Tint = 'surface' | 'blue' | 'cream' | 'mint' | 'lilac' | 'peach';
const tintClass: Record<Tint, string> = {
  surface: 'bg-surface',
  blue: 'bg-tint-blue',
  cream: 'bg-tint-cream',
  mint: 'bg-tint-mint',
  lilac: 'bg-tint-lilac',
  peach: 'bg-tint-peach',
};
export function Card({ tint = 'surface', className = '', ...rest }: HTMLAttributes<HTMLDivElement> & { tint?: Tint }) {
  return <div className={`rounded-card border border-line/60 p-5 shadow-soft md:p-6 ${tintClass[tint]} ${className}`} {...rest} />;
}

/* ---------- Avatar: initials on a pastel disc (demo members are labelled elsewhere) ---------- */
const avatarTints = ['bg-tint-blue', 'bg-tint-cream', 'bg-tint-mint', 'bg-tint-lilac', 'bg-tint-peach'];
export function Avatar({ name, size = 40, tint, className = '' }: { name: string; size?: number; tint?: number; className?: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const idx = tint ?? (name.charCodeAt(0) || 0) % avatarTints.length;
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-white font-display font-bold text-ink ${avatarTints[idx]} ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initial}
    </span>
  );
}

/* ---------- Toggle: role=switch ---------- */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-11 w-16 shrink-0 items-center justify-center disabled:opacity-50"
    >
      <span className={`relative h-7 w-12 rounded-pill transition-colors duration-200 ${checked ? 'bg-ink' : 'bg-line'}`}>
        <span
          className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ${checked ? 'translate-x-5' : 'translate-x-0'}`}
          style={{ transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)' }}
        />
      </span>
    </button>
  );
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-2xl bg-line/70 ${className}`} />;
}

/* ---------- ProgressBar: transform-only fill, clamped to [0, max] ---------- */
export function ProgressBar({ value, max = 100, label, className = '' }: { value: number; max?: number; label: string; className?: string }) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(safeMax, value));
  const pct = clamped / safeMax;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={safeMax} aria-valuenow={clamped} className={`h-2 w-full overflow-hidden rounded-pill bg-line ${className}`}>
      <div className="h-full origin-left rounded-pill bg-ink transition-transform duration-500" style={{ transform: `scaleX(${pct})`, transitionTimingFunction: 'cubic-bezier(.22,1,.36,1)' }} />
    </div>
  );
}

/* ---------- EmptyState ---------- */
export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line bg-surface px-6 py-10 text-center">
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {action}
    </div>
  );
}

/* ---------- Input / Textarea ---------- */
export const inputCls =
  'w-full min-h-11 rounded-2xl border border-line bg-surface px-4 py-3 text-base text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={inputCls} {...props} />;
}

