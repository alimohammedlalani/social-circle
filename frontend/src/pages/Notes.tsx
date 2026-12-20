import { AppShell } from '../components/layout/AppShell';
import { Button, Card, EmptyState } from '../components/ui';
import { actions, useStore } from '../state/store';
import { Reveal } from '../lib/motion/Reveal';
import { useNotes, useSentNotes } from '../api/queries';
import { isDemoMode } from '../api/client';

/** Private thank-you notes. Individual read state, separate Received & Sent, designed empty states. */
export default function Notes() {
  const inbox = useStore((s) => s.thanksInbox);
  const sent = useStore((s) => s.thanksSent);
  const receivedQuery = useNotes();
  const sentQuery = useSentNotes();
  const liveInbox = receivedQuery.data ?? [];
  const liveSent = sentQuery.data ?? [];
  const hasUnread = isDemoMode && inbox.some((n) => !n.read);

  return (
    <AppShell>
      <Reveal className="mb-6">
        <h1 className="flex items-center gap-3 font-display text-display-md font-bold">
          Notes
          {hasUnread && <span aria-label="Unread notes" className="h-2.5 w-2.5 rounded-full bg-brand-rose" />}
        </h1>
        <p className="mt-2 max-w-2xl text-muted">
          Private thank-you notes. Only the sender and recipient can read them—never shown publicly or counted.
        </p>
      </Reveal>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <section aria-labelledby="inbox-h" className="grid content-start gap-3">
          <h2 id="inbox-h" className="text-lg font-bold">Received</h2>
          {(isDemoMode ? inbox.length : liveInbox.length) === 0 ? (
            <EmptyState
              title="No received notes yet"
              body="When a student sends you a private thank-you from a helpful thread reply, it will appear here."
            />
          ) : isDemoMode ? (
            inbox.map((n) => (
              <Card key={n.id} tint="peach" className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">From {n.from}</p>
                  {!n.read && (
                    <span className="rounded-pill bg-white/80 px-2 py-0.5 text-xs font-semibold text-ink">New</span>
                  )}
                </div>
                <p className="text-sm">{n.note}</p>
                {n.createdAt && (
                  <p className="text-xs text-muted">{new Date(n.createdAt).toLocaleString()}</p>
                )}
                {!n.read && (
                  <Button variant="ghost" className="mt-1 justify-self-start" onClick={() => actions.markThanksRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </Card>
            ))
          ) : (
            liveInbox.map((n) => (
              <Card key={n.id} tint="peach" className="grid gap-2">
                <p className="text-sm font-semibold">From {n.from_user}</p>
                <p className="text-sm">{n.note}</p>
              </Card>
            ))
          )}
        </section>

        <section aria-labelledby="sent-h" className="grid content-start gap-3">
          <h2 id="sent-h" className="text-lg font-bold">Sent</h2>
          {(isDemoMode ? sent.length : liveSent.length) === 0 ? (
            <EmptyState
              title="No sent notes yet"
              body="Open any helpful reply in a community thread and choose Send a private thank-you."
            />
          ) : isDemoMode ? (
            sent.map((n) => (
              <Card key={n.id} tint="mint" className="grid gap-2">
                <p className="text-sm font-semibold">To {n.to}</p>
                <p className="text-sm">{n.note}</p>
                {n.createdAt && (
                  <p className="text-xs text-muted">{new Date(n.createdAt).toLocaleString()}</p>
                )}
              </Card>
            ))
          ) : (
            liveSent.map((n) => (
              <Card key={n.id} tint="mint" className="grid gap-2">
                <p className="text-sm font-semibold">To {n.to_user}</p>
                <p className="text-sm">{n.note}</p>
              </Card>
            ))
          )}
        </section>
      </div>
    </AppShell>
  );
}
