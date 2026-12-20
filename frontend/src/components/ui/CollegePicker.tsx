import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

/* College search with a small curated dataset plus optional Nominatim lookup.
 * Towns and streets are never labelled as colleges. Manually entered names are
 * clearly marked as self-reported and unverified. */

interface NominatimPlace {
  place_id: number;
  name?: string;
  display_name: string;
  category?: string;
  type?: string;
  address?: Record<string, string>;
}

interface CollegeOption {
  key: string;
  label: string;
  detail: string;
  source: 'curated' | 'osm' | 'typed';
}

const CURATED_COLLEGES: CollegeOption[] = [
  { key: 'c-kvc', label: 'Krishna Valley College', detail: 'Hyderabad, Telangana', source: 'curated' },
  { key: 'c-cit', label: 'Coastal Institute of Technology', detail: 'Visakhapatnam, Andhra Pradesh', source: 'curated' },
  { key: 'c-gac', label: 'Godavari Arts College', detail: 'Rajahmundry, Andhra Pradesh', source: 'curated' },
  { key: 'c-hvec', label: 'Hill View Engineering College', detail: 'Warangal, Telangana', source: 'curated' },
  { key: 'c-iith', label: 'IIT Hyderabad', detail: 'Kandi, Telangana', source: 'curated' },
  { key: 'c-iiith', label: 'IIIT Hyderabad', detail: 'Hyderabad, Telangana', source: 'curated' },
  { key: 'c-nitw', label: 'NIT Warangal', detail: 'Warangal, Telangana', source: 'curated' },
  { key: 'c-osmania', label: 'Osmania University', detail: 'Hyderabad, Telangana', source: 'curated' },
  { key: 'c-jntuh', label: 'JNTU Hyderabad', detail: 'Hyderabad, Telangana', source: 'curated' },
  { key: 'c-uoh', label: 'University of Hyderabad', detail: 'Hyderabad, Telangana', source: 'curated' },
];

const EDU_TYPES = new Set(['college', 'university']);
const DEBOUNCE_MS = 500;
const MIN_QUERY = 3;

function toOption(p: NominatimPlace): CollegeOption | null {
  const name = p.name?.trim() || p.display_name.split(',')[0].trim();
  if (!name || p.category !== 'amenity' || !EDU_TYPES.has(p.type ?? '')) return null;
  const a = p.address ?? {};
  const place = a.city || a.town || a.village || a.county || a.state_district || '';
  const detail = [place, a.state].filter(Boolean).join(', ');
  return { key: `osm-${p.place_id}`, label: name, detail, source: 'osm' };
}

export function CollegePicker({ value, onChange, id = 'college' }: { value: string; onChange: (v: string) => void; id?: string }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [remoteResults, setRemoteResults] = useState<CollegeOption[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [active, setActive] = useState(-1);
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  const typed = query.trim();
  const qLower = typed.toLowerCase();
  const curatedMatches = typed.length >= 2
    ? CURATED_COLLEGES.filter((c) => c.label.toLowerCase().includes(qLower) || c.detail.toLowerCase().includes(qLower))
    : [];

  // Debounced lookup only when query has enough characters and curated list doesn't already cover it well.
  useEffect(() => {
    if (typed.length < MIN_QUERY) {
      setRemoteResults([]);
      setStatus('idle');
      return;
    }
    const ctl = new AbortController();
    setStatus('loading');
    const t = window.setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&countrycodes=in&q=${encodeURIComponent(typed)}`;
        const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as NominatimPlace[];
        const opts = data.map(toOption).filter((o): o is CollegeOption => o !== null);
        const seen = new Set<string>(CURATED_COLLEGES.map((c) => c.label.toLowerCase()));
        const unique = opts.filter((o) => {
          const k = o.label.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        setRemoteResults(unique);
        setStatus('done');
        setActive(-1);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setRemoteResults([]);
        setStatus('error');
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(t);
      ctl.abort();
    };
  }, [typed]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) {
        setOpen(false);
        setActive(-1);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const combined = [...curatedMatches, ...remoteResults];
  const canUseTyped = typed.length >= 2 && !combined.some((r) => r.label.toLowerCase() === qLower);
  const options: CollegeOption[] = [
    ...combined,
    ...(canUseTyped ? [{ key: 'typed', label: typed, detail: 'Self-reported (unverified)', source: 'typed' as const }] : []),
  ];

  const isExpanded = open && options.length > 0;
  const safeActive = isExpanded && active >= 0 && active < options.length ? active : -1;

  const choose = (opt: CollegeOption) => {
    const full = opt.source !== 'typed' && opt.detail ? `${opt.label}, ${opt.detail}` : opt.label;
    onChange(full);
    setQuery('');
    setOpen(false);
    setActive(-1);
    setStatus('idle');
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Home' && isExpanded) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End' && isExpanded) {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === 'Enter' && isExpanded && safeActive >= 0 && options[safeActive]) {
      e.preventDefault();
      choose(options[safeActive]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    }
  };

  if (value) {
    return (
      <div className="flex w-full min-w-0 items-start justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-muted">Your college (self-reported)</p>
          <p className="break-words font-semibold leading-snug">{value}</p>
        </div>
        <button type="button" onClick={() => onChange('')} className="min-h-11 shrink-0 rounded-pill px-3 text-sm font-semibold underline-offset-4 hover:underline">
          Change
        </button>
      </div>
    );
  }

  return (
    <div ref={wrap} className="relative grid gap-2">
      <label htmlFor={id} className="sr-only">Search for your college</label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={safeActive >= 0 ? `${listId}-${safeActive}` : undefined}
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder="Type your college name or city"
          className="min-h-14 w-full rounded-2xl border border-line bg-surface px-4 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />

        <p className="mt-1.5 text-xs text-muted" aria-live="polite">
          {status === 'loading' && 'Searching…'}
          {status === 'idle' && typed.length > 0 && typed.length < MIN_QUERY && `Keep typing, or choose your entry below as self-reported.`}
          {status === 'idle' && typed.length === 0 && 'Start typing to search colleges or enter yours manually.'}
          {status === 'done' && combined.length === 0 && 'No matching institutions found. You can enter the name as self-reported.'}
          {status === 'error' && 'External search is unavailable. Curated matches and manual entry still work.'}
        </p>

        {isExpanded && (
          <div id={listId} role="listbox" aria-label="College suggestions" className="absolute left-0 right-0 top-full z-20 mt-2 max-h-72 overflow-auto rounded-2xl border border-line bg-surface p-2 shadow-lift">
            {options.map((o, i) => (
              <div
                key={o.key}
                id={`${listId}-${i}`}
                data-kind={o.source}
                role="option"
                aria-selected={i === safeActive}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(o);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl px-3 py-2 ${i === safeActive ? 'bg-tint-cream' : ''}`}
              >
                <span aria-hidden="true" className="mt-1 text-base">{o.source === 'typed' ? '＋' : '🎓'}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{o.label}</span>
                  {o.detail && <span className="block truncate text-xs text-muted">{o.detail}</span>}
                </span>
              </div>
            ))}
            <p className="px-3 pb-1 pt-2 text-[11px] text-muted">Selection is self-reported and not institutional verification. Map data © OpenStreetMap contributors.</p>
          </div>
        )}
      </div>
    </div>
  );
}
