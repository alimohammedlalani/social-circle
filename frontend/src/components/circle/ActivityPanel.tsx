import { useLayoutEffect, useRef, useState } from 'react';
import type { Activity, ChatMessage } from '../../api/types';
import { Avatar, Button, DemoTag, Input, ProgressBar, Skeleton } from '../ui';
import { Flip, reducedMotion } from '../../lib/motion/gsap';
import { DEMO_BY_ID } from '../../api/mock/fixtures';
import { actions, useStore } from '../../state/store';
import { isDemoMode } from '../../api/client';
import { useCircleMutations, useCurrentActivity } from '../../api/queries';

const nameOf = (id: string) => (id === 'me' ? 'You' : DEMO_BY_ID[id]?.firstName ?? id);

const MEMBER_TEMPLATES = [
  { id: 'intro_round', label: 'Intro round', title: 'A small introduction', prompt: 'Share one small thing you are curious about.' },
  { id: 'interest_question', label: 'Shared interest', title: 'Shared-interest question', prompt: 'What draws you to one shared interest?' },
  { id: 'paired', label: 'Paired conversation', title: 'Paired conversation', prompt: 'Reply to a member’s thought with one follow-up question.' },
] as const;

export function ActivityPanel({
  activity,
  messages,
  circleId = '',
}: {
  activity: Activity | null;
  messages: ChatMessage[];
  circleId?: string;
}) {
  if (!isDemoMode) {
    return <LiveActivityPanel circleId={circleId} />;
  }
  return <DemoActivityPanel activity={activity} messages={messages} />;
}

function LiveActivityPanel({ circleId }: { circleId: string }) {
  const query = useCurrentActivity(circleId);
  const mutations = useCircleMutations(circleId);
  const [draft, setDraft] = useState('');
  const [replyTurnId, setReplyTurnId] = useState('');
  const [actionError, setActionError] = useState('');
  const [creating, setCreating] = useState(false);
  const [template, setTemplate] = useState<'intro_round' | 'interest_question' | 'paired'>('interest_question');
  const [title, setTitle] = useState<string>(MEMBER_TEMPLATES[1].title);
  const [prompt, setPrompt] = useState<string>(MEMBER_TEMPLATES[1].prompt);

  if (query.isLoading) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label="Loading activity">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-3 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-red-700" role="alert">
          {query.error instanceof Error ? query.error.message : 'Could not load activity.'}
        </p>
        <Button variant="ghost" className="justify-self-start" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const data = query.data;
  const activity = data?.activity ?? null;
  const canCreate = !!data?.can_create_member_led;

  if (!activity) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-muted">No activity yet.</p>
        {canCreate && !creating && (
          <Button variant="ghost" className="justify-self-start" onClick={() => setCreating(true)}>
            Start a member round
          </Button>
        )}
        {canCreate && creating && (
          <form
            className="grid gap-3 rounded-2xl border border-line bg-bg/60 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              setActionError('');
              mutations.createActivity.mutate(
                { type: template, title: title.trim(), prompt: prompt.trim() },
                {
                  onSuccess: () => {
                    setCreating(false);
                  },
                  onError: (err) => setActionError(err.message),
                },
              );
            }}
          >
            <label htmlFor="act-template" className="text-xs font-semibold text-muted">Template</label>
            <select
              id="act-template"
              value={template}
              disabled={mutations.createActivity.isPending}
              onChange={(e) => {
                const val = e.target.value as typeof template;
                setTemplate(val);
                const found = MEMBER_TEMPLATES.find((t) => t.id === val);
                if (found) {
                  setTitle(found.title);
                  setPrompt(found.prompt);
                }
              }}
              className="min-h-11 rounded-2xl border border-line bg-surface px-3 text-sm"
            >
              {MEMBER_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
            <label htmlFor="act-title" className="text-xs font-semibold text-muted">Title</label>
            <Input
              id="act-title"
              value={title}
              disabled={mutations.createActivity.isPending}
              onChange={(e) => setTitle(e.target.value)}
            />
            <label htmlFor="act-prompt" className="text-xs font-semibold text-muted">Prompt</label>
            <textarea
              id="act-prompt"
              rows={2}
              value={prompt}
              disabled={mutations.createActivity.isPending}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-2xl border border-line bg-surface p-3 text-sm"
            />
            {actionError && <p role="alert" className="text-xs text-red-700">{actionError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={mutations.createActivity.isPending || !title.trim() || !prompt.trim()}
              >
                {mutations.createActivity.isPending ? 'Starting…' : 'Start round'}
              </Button>
              <Button
                variant="ghost"
                disabled={mutations.createActivity.isPending}
                onClick={() => {
                  setCreating(false);
                  setActionError('');
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    );
  }

  const done = activity.status === 'completed';
  const requiresReply = activity.type === 'paired';
  const submitting = mutations.takeTurn.isPending || mutations.skipTurn.isPending;
  const replyOptions = activity.turns.filter((t) => t.responded && t.response);

  const handleRespond = () => {
    if (submitting || !draft.trim() || (requiresReply && !replyTurnId)) return;
    setActionError('');
    mutations.takeTurn.mutate(
      {
        activity_id: activity.id,
        response: draft.trim(),
        reply_to_turn_id: replyTurnId || null,
      },
      {
        onSuccess: () => {
          setDraft('');
          setReplyTurnId('');
        },
        onError: (err) => setActionError(err.message),
      },
    );
  };

  const handleSkip = () => {
    if (submitting) return;
    setActionError('');
    mutations.skipTurn.mutate(activity.id, {
      onError: (err) => setActionError(err.message),
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          {activity.title} · {activity.initiated_by === 'ai' ? 'AI-started' : 'Member-started'}
        </p>
        <p className="mt-1 text-base font-semibold">{activity.prompt}</p>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Turn order">
        {activity.turns.map((t) => {
          const isCurrent = !done && activity.current_turn_user_id === t.user_id;
          return (
            <div
              key={t.id}
              className={`flex items-center gap-1.5 rounded-pill px-2.5 py-1 ${
                isCurrent ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface' : ''
              }`}
            >
              <Avatar name={t.first_name} size={28} />
              <span className={`text-sm ${isCurrent ? 'font-bold text-ink' : 'text-muted'}`}>
                {t.first_name}
              </span>
              {t.responded && <span aria-label="responded" className="text-xs text-ink">✓</span>}
            </div>
          );
        })}
      </div>

      <p className="text-sm" aria-live="polite">
        {done
          ? 'This round is complete. Thank you.'
          : activity.is_my_turn
            ? 'It is your turn. Share a line or skip privately.'
            : activity.my_state === 'skipped'
              ? 'You skipped privately. Waiting for the group.'
              : `It is ${activity.current_turn_first_name ?? 'a member'}'s turn.`}
      </p>

      {activity.is_my_turn && !done && (
        <div className="flex flex-col gap-3">
          <label htmlFor="live-turn-draft" className="sr-only">Your response</label>
          <textarea
            id="live-turn-draft"
            data-lenis-prevent
            value={draft}
            disabled={submitting}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Your response"
            className="w-full rounded-2xl border border-line bg-surface p-3 text-base disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
          {(requiresReply || replyOptions.length > 0) && (
            <div className="grid gap-1">
              <label htmlFor="live-turn-reply" className="text-xs font-semibold text-muted">
                {requiresReply ? 'Reply to a member (required)' : 'Reply to a turn (optional)'}
              </label>
              <select
                id="live-turn-reply"
                value={replyTurnId}
                disabled={submitting}
                onChange={(e) => setReplyTurnId(e.target.value)}
                required={requiresReply}
                className="min-h-11 rounded-2xl border border-line bg-surface px-3 text-sm disabled:opacity-60"
              >
                <option value="">{requiresReply ? 'Select a member to reply to' : 'No specific reply'}</option>
                {replyOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.first_name}: {(t.response ?? '').slice(0, 48)}
                    {(t.response ?? '').length > 48 ? '…' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
          {actionError && <p role="alert" className="text-xs text-red-700">{actionError}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={submitting || !draft.trim() || (requiresReply && !replyTurnId)}
              onClick={handleRespond}
            >
              {mutations.takeTurn.isPending ? 'Sending…' : 'Send response'}
            </Button>
            {/* Private skip: nothing is posted or revealed to the group. */}
            <Button variant="ghost" disabled={submitting} onClick={handleSkip}>
              {mutations.skipTurn.isPending ? 'Skipping…' : 'Skip privately'}
            </Button>
          </div>
        </div>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
          <span>Round progress (quorum)</span>
          <span>{Math.min(activity.responded_count, activity.quorum)} / {activity.quorum}</span>
        </div>
        <ProgressBar
          value={Math.min(activity.responded_count, activity.quorum)}
          max={activity.quorum}
          label="Group progress for this round"
        />
      </div>
    </div>
  );
}

/** Demo-mode activity panel: prompt, explicit turn order, private skip, group-level progress only. */
function DemoActivityPanel({ activity, messages }: { activity: Activity | null; messages: ChatMessage[] }) {
  const blocked = useStore((s) => s.blockedIds);
  const [draft, setDraft] = useState('');
  const [replyMessageId, setReplyMessageId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const hl = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const stateRef = useRef<Flip.FlipState | null>(null);
  const currentIndex = activity?.currentIndex ?? 0;

  // biome-ignore lint/correctness/useExhaustiveDependencies: replays on turn or activity change
  useLayoutEffect(() => {
    const pill = hl.current;
    const target = wrap.current?.querySelector<HTMLElement>(`[data-turn="${currentIndex}"]`);
    if (!pill || !target) return;
    if (!stateRef.current) {
      Flip.fit(pill, target, { duration: 0 });
      stateRef.current = Flip.getState(pill);
      return;
    }
    const st = Flip.getState(pill);
    Flip.fit(pill, target, { duration: 0 });
    Flip.from(st, { duration: reducedMotion() ? 0.15 : 0.45, ease: 'power3.inOut', absolute: true });
  }, [currentIndex, activity?.id]);

  if (!activity) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-muted">No activity right now. Members or the facilitator can start a round when ready.</p>
        <Button variant="ghost" className="justify-self-start" onClick={() => actions.startActivity('shared_interest', 'member')}>
          Start a member round
        </Button>
      </div>
    );
  }

  const currentTurn = activity.turns[activity.currentIndex];
  const myTurn = currentTurn?.memberId === 'me' && currentTurn.state === 'pending' && activity.status === 'active';
  const responded = activity.turns.filter((t) => t.state === 'responded').length;
  const done = activity.status === 'complete';

  const replyCandidates = messages.filter(
    (m) =>
      m.senderType !== 'system' &&
      m.senderId !== 'me' &&
      !(m.senderId && blocked.includes(m.senderId)),
  );

  const handleRespond = () => {
    if (submitting || !draft.trim() || !myTurn) return;
    setSubmitting(true);
    try {
      const ok = actions.respondTurn(draft.trim(), replyMessageId || null);
      if (ok) {
        setDraft('');
        setReplyMessageId('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = () => {
    if (submitting || !myTurn) return;
    setSubmitting(true);
    try {
      actions.skipTurn();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          {activity.title} · {activity.initiatedBy === 'ai' ? 'AI-started' : 'Member-started'}
        </p>
        <p className="mt-1 text-base font-semibold">{activity.prompt}</p>
      </div>

      <div ref={wrap} className="relative flex flex-wrap gap-2" aria-label="Turn order">
        {!done && (
          <div ref={hl} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 rounded-pill ring-2 ring-ink ring-offset-2 ring-offset-surface" />
        )}
        {activity.turns.map((t, i) => (
          <div key={t.memberId} data-turn={i} className="relative z-[1] flex items-center gap-1.5 rounded-pill px-2 py-1">
            <Avatar name={nameOf(t.memberId)} size={28} />
            <span className={`text-sm ${i === activity.currentIndex && !done ? 'font-bold text-ink' : 'text-muted'}`}>
              {nameOf(t.memberId)}
            </span>
            {t.state === 'responded' && <span aria-label="responded" className="text-xs text-ink">✓</span>}
            {t.memberId !== 'me' && <DemoTag />}
          </div>
        ))}
      </div>

      <p className="text-sm" aria-live="polite">
        {done
          ? 'This round is complete. Thank you.'
          : myTurn
            ? 'It is your turn. Share a line or skip privately.'
            : `Waiting for ${nameOf(currentTurn?.memberId ?? '')}'s turn.`}
      </p>

      {myTurn && !done && (
        <div className="flex flex-col gap-3">
          <label htmlFor="turn-draft" className="sr-only">Your response</label>
          <textarea
            id="turn-draft"
            data-lenis-prevent
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="Your response"
            className="w-full rounded-2xl border border-line bg-surface p-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
          {replyCandidates.length > 0 && (
            <div className="grid gap-1">
              <label htmlFor="turn-reply-target" className="text-xs font-semibold text-muted">
                Reply to a specific message (optional)
              </label>
              <select
                id="turn-reply-target"
                value={replyMessageId}
                onChange={(e) => setReplyMessageId(e.target.value)}
                className="min-h-11 rounded-2xl border border-line bg-surface px-3 text-sm"
              >
                <option value="">No specific message</option>
                {replyCandidates.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.senderType === 'ai' ? 'AI facilitator' : nameOf(m.senderId ?? '')}: {m.content.slice(0, 48)}
                    {m.content.length > 48 ? '…' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button disabled={!draft.trim() || submitting} onClick={handleRespond}>
              Send response
            </Button>
            <Button variant="ghost" disabled={submitting} onClick={handleSkip}>
              Skip privately
            </Button>
          </div>
        </div>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
          <span>Round progress (quorum)</span>
          <span>{Math.min(responded, activity.quorum)} / {activity.quorum}</span>
        </div>
        <ProgressBar value={Math.min(responded, activity.quorum)} max={activity.quorum} label="Group progress for this round" />
      </div>
    </div>
  );
}
