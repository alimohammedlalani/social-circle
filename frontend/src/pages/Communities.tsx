import { useMemo, useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ArcField } from '../components/brand/ArcField';
import { Button, Chip, EmptyState, Input, Modal, Pill, Skeleton, Tabs, useToast } from '../components/ui';
import { useCommunities, useCommunityMutations, useThreads } from '../api/queries';
import { isDemoMode } from '../api/client';
import { actions, useStore } from '../state/store';
import { Reveal } from '../lib/motion/Reveal';
import { Stagger } from '../lib/motion/Stagger';
import { gsap, reducedMotion } from '../lib/motion/gsap';
import type { Community } from '../api/types';

const TINT: Record<Community['tint'], string> = {
  blue: 'bg-tint-blue',
  cream: 'bg-tint-cream',
  mint: 'bg-tint-mint',
  lilac: 'bg-tint-lilac',
  peach: 'bg-tint-peach',
};
const CATEGORIES = ['All', 'Creative', 'Builders', 'Tech', 'Games', 'Music', 'General'];

/** Tilt 3 degrees with a small lift on hover (0.3s). Disabled on touch devices and reduced motion. */
function useTilt() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(el, { rotateY: px * 5, rotateX: -py * 5, y: -3, duration: 0.25, ease: 'power2.out', transformPerspective: 800 });
    };
    const onLeave = () => gsap.to(el, { rotateX: 0, rotateY: 0, y: 0, duration: 0.25, ease: 'power2.out' });
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, []);
  return ref;
}

function CommunityCard({ c, joined, onToggle }: { c: Community; joined: boolean; onToggle: () => void }) {
  const tilt = useTilt();
  return (
    <div ref={tilt} className={`group flex h-full flex-col gap-3 rounded-card border border-line/60 p-5 shadow-soft md:p-6 ${TINT[c.tint]}`}>
      <div className="flex items-start justify-between gap-2">
        <Link to={`/communities/${c.id}`} className="text-xl font-bold underline-offset-4 hover:underline">
          {c.name}
        </Link>
        {joined && <Pill className="shrink-0 bg-white">Joined</Pill>}
      </div>
      {c.category && <span className="text-xs font-semibold uppercase tracking-wide text-muted">{c.category}</span>}
      <p className="text-sm text-ink/80">{c.description}</p>
      {c.tags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {c.tags.map((t) => (
            <li key={t} className="rounded-pill bg-white/75 px-3 py-1 text-xs font-medium">{t}</li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-2">
        <Button variant={joined ? 'ghost' : 'ink'} onClick={onToggle}>{joined ? 'Leave' : 'Join'}</Button>
        <Link to={`/communities/${c.id}`} className="inline-flex min-h-11 items-center rounded-pill px-3 text-sm font-semibold text-ink hover:underline">
          Open
        </Link>
      </div>
    </div>
  );
}

export default function Communities() {
  const toast = useToast();
  const { data: communities, isLoading, isError, refetch } = useCommunities();
  const mutations = useCommunityMutations();
  const { data: threads } = useThreads();
  const joined = useStore((s) => s.joined);
  const myInterests = useStore((s) => s.me.interests);

  const [tab, setTab] = useState('suggested');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [newCategory, setNewCategory] = useState('General');
  const [newTags, setNewTags] = useState('');
  const [formError, setFormError] = useState('');

  const all = communities ?? [];
  const q = search.trim().toLowerCase();

  const { mine, suggested, recommended } = useMemo(() => {
    const memberOf = (c: Community) => (isDemoMode ? joined.includes(c.id) : !!c.joined);
    const matches = (c: Community) => {
      const matchCat = category === 'All' || (c.category ?? 'General').toLowerCase() === category.toLowerCase();
      const matchQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q));
      return matchCat && matchQuery;
    };
    const unjoined = all.filter((c) => !memberOf(c));
    const scored = unjoined
      .map((c) => ({ c, score: c.tags.filter((t) => myInterests.includes(t.toLowerCase())).length }))
      .sort((a, b) => b.score - a.score);
    return {
      mine: all.filter((c) => memberOf(c) && matches(c)),
      suggested: unjoined.filter(matches),
      recommended: scored.slice(0, 3).map((x) => x.c),
    };
  }, [all, joined, q, category, myInterests]);

  const newHere = useMemo(() => {
    const seen = new Set<string>();
    return (threads ?? [])
      .filter((t) => t.pinnedNewHere && t.title.trim())
      .filter((t) => {
        if (seen.has(t.title)) return false;
        seen.add(t.title);
        return true;
      })
      .slice(0, 3);
  }, [threads]);

  const handleToggle = (c: Community, currentlyJoined: boolean) => {
    if (isDemoMode) {
      if (currentlyJoined) {
        actions.leaveCommunity(c.id);
        toast.push({ title: `Left ${c.name}.` });
      } else {
        actions.joinCommunity(c.id);
        toast.push({ title: `Joined ${c.name}.` });
      }
      return;
    }
    const mut = currentlyJoined ? mutations.leave : mutations.join;
    mut.mutate(c.id, {
      onSuccess: () => toast.push({ title: currentlyJoined ? `Left ${c.name}.` : `Joined ${c.name}.` }),
      onError: (err) => toast.push({ title: err.message, tone: 'error' }),
    });
  };

  const handleCreate = () => {
    const cleanName = name.trim();
    const cleanDesc = desc.trim();
    if (!cleanName) {
      setFormError('Give your community a name.');
      return;
    }
    if (all.some((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      setFormError('A community with this name already exists.');
      return;
    }
    const tags = newTags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 6);
    setFormError('');
    if (isDemoMode) {
      actions.createCommunity(cleanName, cleanDesc, newCategory, tags);
      setTab('joined');
      toast.push({ title: `Created ${cleanName}.` });
      setName('');
      setDesc('');
      setNewTags('');
      setNewCategory('General');
      setCreating(false);
      return;
    }
    mutations.createCommunity.mutate(
      { name: cleanName, description: cleanDesc, interest_tags: tags.length ? tags : ['general'] },
      {
        onSuccess: () => {
          setTab('joined');
          toast.push({ title: `Created ${cleanName}.` });
          setName('');
          setDesc('');
          setNewTags('');
          setNewCategory('General');
          setCreating(false);
        },
        onError: (err) => setFormError(err.message),
      },
    );
  };

  const rail = recommended.length > 0 || newHere.length > 0 ? (
    <div className="grid gap-6">
      {recommended.length > 0 && (
        <section aria-labelledby="for-you" className="grid gap-3">
          <h2 id="for-you" className="text-base font-bold">Recommended for you</h2>
          {recommended.map((c) => (
            <Link key={c.id} to={`/communities/${c.id}`} className={`rounded-2xl p-4 text-sm ${TINT[c.tint]}`}>
              <span className="block font-semibold">{c.name}</span>
              <span className="mt-0.5 line-clamp-2 text-xs text-ink/75">{c.description}</span>
            </Link>
          ))}
        </section>
      )}
      {newHere.length > 0 && (
        <section aria-labelledby="new-here" className="grid gap-3">
          <h2 id="new-here" className="text-base font-bold">Newcomer prompts</h2>
          {newHere.map((t) => (
            <Link key={t.id} to={`/threads/${t.id}`} className="rounded-2xl border border-line bg-surface p-4 text-sm hover:bg-tint-cream/40">
              <span className="block font-semibold">{t.title}</span>
              <span className="mt-1 line-clamp-2 text-xs text-muted">{t.body}</span>
            </Link>
          ))}
        </section>
      )}
    </div>
  ) : undefined;

  return (
    <AppShell rail={rail} action={{ onClick: () => setCreating(true), label: 'Create community' }}>
      <Reveal className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">Explore communities</p>
          <h1 className="font-display text-display-md font-bold">Find your people, one topic at a time.</h1>
        </div>
        <Button onClick={() => setCreating(true)}>Create community</Button>
      </Reveal>

      {/* Search and filters */}
      <div className="mb-5 grid gap-3">
        <label htmlFor="community-search" className="sr-only">Search communities</label>
        <Input
          id="community-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, topic, or interest tag"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          {CATEGORIES.map((cat) => (
            <Chip key={cat} selected={category === cat} onClick={() => setCategory(cat)}>
              {cat}
            </Chip>
          ))}
        </div>
      </div>

      <Tabs
        label="Community views"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'suggested', label: `Discover (${suggested.length})` },
          { id: 'joined', label: `Joined (${mine.length})` },
        ]}
      />

      <div className="mt-6" role="tabpanel" aria-label={tab === 'suggested' ? 'Discover' : 'Joined'}>
        {isError && (
          <EmptyState
            title="Could not load communities"
            body="Check your connection and try again."
            action={<Button variant="ghost" onClick={() => void refetch()}>Try again</Button>}
          />
        )}
        {isLoading && (
          <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        )}
        {!isLoading && !isError && tab === 'suggested' && (
          suggested.length === 0 ? (
            <EmptyState
              title="No matching communities"
              body={q || category !== 'All' ? 'Try clearing your search or category filter.' : 'You have joined every available community!'}
              action={
                (q || category !== 'All') ? (
                  <Button variant="ghost" onClick={() => { setSearch(''); setCategory('All'); }}>Clear filters</Button>
                ) : (
                  <Button variant="ghost" onClick={() => setCreating(true)}>Create a community</Button>
                )
              }
            />
          ) : (
            <Stagger as="ul" selector=":scope > li" className="grid gap-4 md:grid-cols-2">
              {suggested.map((c) => (
                <li key={c.id}>
                  <CommunityCard c={c} joined={false} onToggle={() => handleToggle(c, false)} />
                </li>
              ))}
            </Stagger>
          )
        )}
        {!isLoading && !isError && tab === 'joined' && (
          mine.length === 0 ? (
            <div className="relative overflow-hidden rounded-card">
              <ArcField className="absolute inset-0 -z-0" variant="soft" drift={false}><span /></ArcField>
              <div className="relative z-[1] p-2">
                <EmptyState
                  title="Nothing joined yet"
                  body="Join a community to see its threads and projects here. You can leave any time."
                  action={<Button variant="ghost" onClick={() => setTab('suggested')}>Browse communities</Button>}
                />
              </div>
            </div>
          ) : (
            <Stagger as="ul" selector=":scope > li" className="grid gap-4 md:grid-cols-2">
              {mine.map((c) => (
                <li key={c.id}>
                  <CommunityCard c={c} joined onToggle={() => handleToggle(c, true)} />
                </li>
              ))}
            </Stagger>
          )
        )}
      </div>

      <Modal open={creating} onClose={() => { setCreating(false); setFormError(''); }} title="Create a community">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate();
          }}
        >
          <div>
            <label htmlFor="cname" className="text-sm font-semibold">Name</label>
            <Input id="cname" value={name} onChange={(e) => { setName(e.target.value); setFormError(''); }} placeholder="For example: Tamil film club" maxLength={60} />
          </div>
          <div>
            <label htmlFor="cdesc" className="text-sm font-semibold">Description</label>
            <textarea id="cdesc" data-lenis-prevent rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Who is it for and what do people talk about?" maxLength={240} className="mt-1 w-full rounded-2xl border border-line bg-surface p-3" />
          </div>
          <div>
            <label htmlFor="ccat" className="text-sm font-semibold">Category</label>
            <select id="ccat" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3 text-sm">
              {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ctags" className="text-sm font-semibold">Interest tags (comma separated)</label>
            <Input id="ctags" value={newTags} onChange={(e) => setNewTags(e.target.value)} placeholder="cinema, reviews, filmmaking" />
          </div>
          {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
          <Button type="submit" disabled={!name.trim() || mutations.createCommunity.isPending}>
            {mutations.createCommunity.isPending ? 'Creating…' : 'Create community'}
          </Button>
        </form>
      </Modal>
    </AppShell>
  );
}
