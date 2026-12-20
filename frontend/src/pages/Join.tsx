import { useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, Card, EmptyState, Pill, useToast } from '../components/ui';
import { actions, useStore } from '../state/store';
import { useCommunities, useCommunityMutations, useThreads } from '../api/queries';
import { api, isDemoMode } from '../api/client';
import { Reveal } from '../lib/motion/Reveal';
import type { Community, Thread } from '../api/types';

function pickSuggested(communities: Community[], interests: string[], joinedIds: string[]): Community[] {
  const unjoined = communities.filter((c) => (isDemoMode ? !joinedIds.includes(c.id) : !c.joined));
  const matches = unjoined.filter((c) => c.tags.some((t) => interests.includes(t.toLowerCase())));
  return (matches.length ? matches : unjoined).slice(0, 3);
}

export default function Join() {
  const nav = useNavigate();
  const toast = useToast();
  const me = useStore((s) => s.me);
  const joined = useStore((s) => s.joined);
  const answered = useStore((s) => s.answeredNewHere);
  const activeCircleId = useStore((s) => s.activeCircleId);
  const circleStatus = useStore((s) => s.circleStatus);
  const leftCircle = useStore((s) => s.leftCircle);
  const { data: communities, isLoading } = useCommunities();
  const mutations = useCommunityMutations();
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [introDraft, setIntroDraft] = useState('');

  const all = communities ?? [];
  const joinedList = useMemo(
    () => all.filter((c) => (isDemoMode ? joined.includes(c.id) : !!c.joined)),
    [all, joined],
  );
  const suggested = useMemo(
    () => pickSuggested(all, me.interests, joined),
    [all, me.interests, joined],
  );

  const openIntroDraft = (thread: Thread) => {
    // Only include an interest if the student explicitly enabled sharing for interests.
    const safeLine =
      me.shared.interests && me.interests[0]
        ? `Hi everyone, I am ${me.firstName || 'new here'} and I am interested in ${me.interests[0]}.`
        : `Hi everyone, I am new here and glad to join this community.`;
    setIntroDraft(safeLine);
    setEditingThreadId(thread.id);
  };

  const publishIntro = async (threadId: string) => {
    const clean = introDraft.trim();
    if (!clean) return;
    if (!isDemoMode) {
      try {
        await api(`/threads/${threadId}/replies`, {
          method: 'POST',
          body: JSON.stringify({ body: clean }),
        });
      } catch (err) {
        toast.push({ title: err instanceof Error ? err.message : 'Could not post introduction.', tone: 'error' });
        return;
      }
    } else {
      actions.addReply(threadId, clean);
    }
    actions.answerNewHere(threadId);
    setEditingThreadId(null);
    setIntroDraft('');
    toast.push({ title: 'Your introduction was posted.' });
  };

  const handleJoin = (c: Community) => {
    if (isDemoMode) {
      actions.joinCommunity(c.id);
      toast.push({ title: `Joined ${c.name}.` });
      return;
    }
    mutations.join.mutate(c.id, {
      onSuccess: () => toast.push({ title: `Joined ${c.name}.` }),
      onError: (err) => toast.push({ title: err.message, tone: 'error' }),
    });
  };

  const handleLeave = (c: Community) => {
    if (isDemoMode) {
      actions.leaveCommunity(c.id);
      toast.push({ title: `Left ${c.name}.` });
      return;
    }
    mutations.leave.mutate(c.id, {
      onSuccess: () => toast.push({ title: `Left ${c.name}.` }),
      onError: (err) => toast.push({ title: err.message, tone: 'error' }),
    });
  };

  const circleCta = () => {
    if (leftCircle) return { label: 'Explore another Circle', to: '/circle/reveal', note: 'You left your previous Circle.' };
    if (activeCircleId && circleStatus === 'active') return { label: 'Open my Circle', to: `/circle/${activeCircleId}`, note: 'Your Circle is active.' };
    if (activeCircleId && circleStatus === 'ready') return { label: 'Review my Circle', to: '/circle/reveal', note: 'Your Circle is ready to preview.' };
    return { label: 'Check Circle status', to: '/circle/reveal', note: 'No Circle is active yet. We will match you when compatible students are ready.' };
  };
  const cta = circleCta();

  return (
    <AppShell>
      <div className="mx-auto grid max-w-4xl gap-8">
        <Reveal>
          <Pill>Your choice</Pill>
          <h1 className="mt-3 font-display text-display-md font-bold">Choose communities to join</h1>
          <p className="mt-2 max-w-2xl text-muted">Nothing is joined or posted automatically. Pick the spaces that fit you, and preview any introduction before publishing.</p>
        </Reveal>

        {/* Suggested */}
        <section aria-labelledby="suggested-h" className="grid gap-4">
          <h2 id="suggested-h" className="text-lg font-bold">Suggested for you</h2>
          {!isLoading && suggested.length === 0 && (
            <EmptyState title="You have joined all suggested communities" body="Browse all communities to discover more or create your own." />
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {suggested.map((c) => (
              <Card key={c.id} tint={c.tint} className="flex h-full flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-lg font-bold">{c.name}</h3>
                </div>
                <p className="text-sm text-ink/80">{c.description}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {c.tags.map((t) => (
                    <li key={t} className="rounded-pill bg-white/70 px-2.5 py-0.5 text-xs font-medium">{t}</li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <Button onClick={() => handleJoin(c)}>Join</Button>
                  <Link to={`/communities/${c.id}`} className="inline-flex min-h-11 items-center rounded-pill px-3 text-sm font-semibold text-ink hover:underline">
                    Preview
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* Joined */}
        <section aria-labelledby="joined-h" className="grid gap-4">
          <h2 id="joined-h" className="text-lg font-bold">Joined communities</h2>
          {joinedList.length === 0 ? (
            <EmptyState title="No communities joined yet" body="Join any suggested space above to see its newcomer prompt here." />
          ) : (
            <div className="grid gap-4">
              {joinedList.map((c) => (
                <JoinedCommunityCard
                  key={c.id}
                  c={c}
                  answered={answered}
                  editingThreadId={editingThreadId}
                  introDraft={introDraft}
                  setIntroDraft={setIntroDraft}
                  setEditingThreadId={setEditingThreadId}
                  onLeave={() => handleLeave(c)}
                  onOpenDraft={openIntroDraft}
                  onPublish={(tid) => void publishIntro(tid)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Circle status CTA */}
        <Card tint="cream" className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Social Circle</p>
            <p className="mt-1 text-sm">{cta.note}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => nav(cta.to)}>{cta.label}</Button>
            <Link to="/communities" className="inline-flex min-h-11 items-center text-sm font-semibold text-muted hover:text-ink">
              Explore all
            </Link>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

function JoinedCommunityCard({
  c,
  answered,
  editingThreadId,
  introDraft,
  setIntroDraft,
  setEditingThreadId,
  onLeave,
  onOpenDraft,
  onPublish,
}: {
  c: Community;
  answered: string[];
  editingThreadId: string | null;
  introDraft: string;
  setIntroDraft: (v: string) => void;
  setEditingThreadId: (id: string | null) => void;
  onLeave: () => void;
  onOpenDraft: (t: Thread) => void;
  onPublish: (tid: string) => void;
}) {
  const { data: threads } = useThreads(c.id);
  const t = threads?.find((th) => th.pinnedNewHere);
  const done = !!t && answered.includes(t.id);
  const isEditing = !!t && editingThreadId === t.id;

  return (
    <Card tint={c.tint} className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-muted">Joined</p>
          <h3 className="text-xl font-bold">{c.name}</h3>
          <p className="text-sm text-ink/80">{c.description}</p>
        </div>
        <Button variant="ghost" onClick={onLeave}>Leave</Button>
      </div>

      {t && (
        <div className="grid gap-3 rounded-2xl bg-surface p-4">
          <div>
            <p className="text-sm font-semibold">{t.title}</p>
            <p className="text-sm text-muted">{t.body}</p>
          </div>
          {done ? (
            <p className="text-sm font-semibold" role="status">Your introduction is posted.</p>
          ) : isEditing ? (
            <div className="grid gap-2">
              <label htmlFor={`intro-${t.id}`} className="text-xs font-semibold text-muted">Preview and edit your introduction</label>
              <textarea
                id={`intro-${t.id}`}
                rows={3}
                value={introDraft}
                onChange={(e) => setIntroDraft(e.target.value)}
                className="w-full rounded-2xl border border-line bg-bg p-3 text-sm"
              />
              <p className="text-xs text-muted">
                Only fields you approved in Profile are included in the draft.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => onPublish(t.id)} disabled={!introDraft.trim()}>Post introduction</Button>
                <Button variant="ghost" onClick={() => setEditingThreadId(null)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" className="justify-self-start" onClick={() => onOpenDraft(t)}>
              Draft introduction
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
