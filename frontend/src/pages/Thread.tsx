import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, Card, DemoTag, EmptyState, Modal, Skeleton, useToast } from '../components/ui';
import { useCurrentUser, useReplies, useRepliesMutations, useThread } from '../api/queries';
import { isDemoMode } from '../api/client';
import { actions, useStore } from '../state/store';
import { DEMO_BY_ID } from '../api/mock/fixtures';
import { Reveal } from '../lib/motion/Reveal';
import { Stagger } from '../lib/motion/Stagger';
import { useLenisLock } from '../lib/motion/lenis';
import type { Reply } from '../api/types';

const nameOf = (id: string) => (id === 'me' ? 'You' : DEMO_BY_ID[id]?.firstName ?? 'Member');
const REPLY_TINT = ['bg-tint-blue', 'bg-tint-cream', 'bg-tint-mint', 'bg-tint-lilac', 'bg-tint-peach'];

export default function Thread() {
  const { id = '' } = useParams();
  const toast = useToast();
  const { data: thread, isLoading, isError } = useThread(id);
  const { data: replies } = useReplies(id);
  const { data: currentUser } = useCurrentUser();
  const mutations = useRepliesMutations(id);
  const helped = useStore((s) => s.helped);
  const blocked = useStore((s) => s.blockedIds);
  const [draft, setDraft] = useState('');
  const [replyError, setReplyError] = useState('');
  const [thanksFor, setThanksFor] = useState<Reply | null>(null);
  const [note, setNote] = useState('');
  useLenisLock(!!thanksFor);

  // Strictly isolated behind demo mode: never auto-reply for real users.
  useEffect(() => {
    if (!isDemoMode || !thread || thread.authorId !== 'me' || !replies) return;
    if (replies.some((r) => r.authorId !== 'me')) return;
    const t = window.setTimeout(() => {
      if (!blocked.includes('tanvi')) {
        actions.addReply(thread.id, 'Demo reply: Try a used camera first. It is cheaper to learn with.', 'tanvi');
      }
    }, 2200);
    return () => window.clearTimeout(t);
  }, [thread, replies, blocked]);

  if (isLoading) {
    return (
      <AppShell>
        <Skeleton className="h-40 w-full" />
      </AppShell>
    );
  }
  if (isError || !thread) {
    return (
      <AppShell>
        <EmptyState
          title="Thread not found"
          body="It may have been moved or removed."
          action={<Link to="/communities" className="inline-flex min-h-11 items-center font-semibold underline">Back to communities</Link>}
        />
      </AppShell>
    );
  }

  const isAsker = isDemoMode ? thread.authorId === 'me' : thread.authorId === currentUser?.user.id;
  const sortedReplies = [...(replies ?? [])].sort((a, b) => a.createdAt - b.createdAt);

  return (
    <AppShell>
      <Reveal className="grid gap-6">
        <Link to={`/communities/${thread.communityId}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-muted hover:text-ink">
          ← Community
        </Link>
        <Card tint="blue" className="grid gap-3 md:p-8">
          <div className="flex items-center gap-2 text-sm text-muted">
            {nameOf(thread.authorId)}
            {DEMO_BY_ID[thread.authorId] && <DemoTag />}
          </div>
          <h1 className="text-2xl font-bold md:text-3xl">{thread.title}</h1>
          <p className="whitespace-pre-line text-base">{thread.body}</p>
        </Card>
      </Reveal>

      <section aria-labelledby="replies-h" className="mt-8 grid gap-4 md:max-w-3xl">
        <h2 id="replies-h" className="text-lg font-bold">Replies</h2>
        {sortedReplies.length === 0 && <EmptyState title="No replies yet" body="Share a helpful answer or follow-up question below." />}
        <Stagger as="ul" selector=":scope > li" className="grid gap-3">
          {sortedReplies.map((r, i) => {
            const isHelped = isDemoMode ? helped.includes(r.id) : r.helpedAsker;
            return (
              <li key={r.id}>
                <article className={`grid gap-2 rounded-card border border-line/60 p-5 shadow-soft ${REPLY_TINT[i % REPLY_TINT.length]}`}>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    {nameOf(r.authorId)}
                    {DEMO_BY_ID[r.authorId] && <DemoTag />}
                  </div>
                  <p className="whitespace-pre-line text-base">{r.body}</p>
                  {isAsker && r.authorId !== 'me' && (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {isHelped ? (
                        <>
                          <span className="rounded-pill bg-surface px-3 py-2 text-sm font-semibold" role="status">
                            Marked helpful
                          </span>
                          <Button variant="ghost" onClick={() => { setThanksFor(r); setNote(''); }}>
                            Send a private thank-you
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            if (isDemoMode) {
                              actions.markHelped(r.id);
                              toast.push({ title: 'Marked as helpful. Only you can see this.' });
                              return;
                            }
                            mutations.helped.mutate(r.id, {
                              onSuccess: () => toast.push({ title: 'Marked as helpful. Only you can see this.' }),
                              onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                            });
                          }}
                        >
                          This helped me
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </Stagger>

        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const clean = draft.trim();
            if (!clean) {
              setReplyError('Write a reply before posting.');
              return;
            }
            setReplyError('');
            if (isDemoMode) {
              actions.addReply(thread.id, clean);
              setDraft('');
              return;
            }
            mutations.reply.mutate(clean, {
              onSuccess: () => setDraft(''),
              onError: (err) => setReplyError(err.message),
            });
          }}
        >
          <label htmlFor="reply" className="text-sm font-semibold">Reply</label>
          <textarea
            id="reply"
            data-lenis-prevent
            rows={3}
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setReplyError(''); }}
            placeholder="Write a helpful reply"
            className="w-full rounded-2xl border border-line bg-surface p-3"
          />
          {replyError && <p role="alert" className="text-xs text-red-700">{replyError}</p>}
          <Button type="submit" disabled={!draft.trim() || mutations.reply.isPending} className="justify-self-start">
            {mutations.reply.isPending ? 'Posting…' : 'Post reply'}
          </Button>
        </form>
      </section>

      <Modal open={!!thanksFor} onClose={() => { setThanksFor(null); setNote(''); }} title="Send a private thank-you">
        <div className="grid gap-4">
          <p className="text-sm text-muted">Delivered privately to {thanksFor ? nameOf(thanksFor.authorId) : 'them'}. Never shown publicly or counted.</p>
          <label htmlFor="thanks-note" className="text-sm font-semibold">Your note</label>
          <textarea
            id="thanks-note"
            data-lenis-prevent
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Say what helped you"
            className="w-full rounded-2xl border border-line bg-surface p-3"
          />
          <div className="flex gap-2">
            <Button
              disabled={!note.trim() || mutations.thanks.isPending}
              onClick={() => {
                if (!thanksFor) return;
                if (isDemoMode) {
                  actions.sendThanks(thanksFor.authorId, nameOf(thanksFor.authorId), note.trim());
                  setThanksFor(null);
                  setNote('');
                  toast.push({ title: 'Private thank-you delivered.' });
                  return;
                }
                mutations.thanks.mutate(
                  { to_user: thanksFor.authorId, note: note.trim(), ref_id: thanksFor.id },
                  {
                    onSuccess: () => {
                      setThanksFor(null);
                      setNote('');
                      toast.push({ title: 'Private thank-you delivered.' });
                    },
                    onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                  },
                );
              }}
            >
              {mutations.thanks.isPending ? 'Sending…' : 'Send private note'}
            </Button>
            <Button variant="ghost" onClick={() => { setThanksFor(null); setNote(''); }}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
