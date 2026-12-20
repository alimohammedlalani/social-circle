import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, Card, EmptyState, Toggle, useToast } from '../components/ui';
import { actions, useStore, SHARED_LABEL } from '../state/store';
import { SHARED_KEYS } from '../api/types';
import { leaveWithUndo } from '../components/circle/leave';
import { Reveal } from '../lib/motion/Reveal';

export default function Settings() {
  const me = useStore((s) => s.me);
  const memory = useStore((s) => s.memory);
  const leftCircle = useStore((s) => s.leftCircle);
  const activeCircleId = useStore((s) => s.activeCircleId);
  const circles = useStore((s) => s.circles);
  const toast = useToast();
  const nav = useNavigate();

  const activeCircle = activeCircleId ? circles[activeCircleId] : undefined;
  const hasActiveCircle = !!activeCircle && activeCircle.status !== 'ended' && !leftCircle;

  return (
    <AppShell>
      <Reveal className="mb-6">
        <h1 className="font-display text-display-md font-bold">Settings and AI memory</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Circle member visibility and AI facilitator context are controlled separately. Private onboarding text is never shared with either.
        </p>
      </Reveal>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <Card className="grid content-start gap-4">
          <div>
            <h2 className="text-lg font-bold">Visible to Circle members</h2>
            <p className="text-xs text-muted">Shown only on your member card inside your Circle.</p>
          </div>
          {SHARED_KEYS.map((k) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{SHARED_LABEL[k]}</span>
              <Toggle
                checked={me.shared[k]}
                onChange={(v) => actions.setShared(k, v)}
                label={`Show ${SHARED_LABEL[k].toLowerCase()} to Circle members`}
              />
            </div>
          ))}
          <Link to="/profile" className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline">
            Preview my member card →
          </Link>
        </Card>

        <Card className="grid content-start gap-4" tint="blue">
          <div>
            <h2 className="text-lg font-bold">Approved for AI facilitator</h2>
            <p className="text-xs text-muted">Used only to write context-aware prompts. Deleting a memory hides it from the facilitator immediately.</p>
          </div>
          {SHARED_KEYS.map((k) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{SHARED_LABEL[k]}</span>
              <Toggle
                checked={me.aiApproved[k]}
                onChange={(v) => actions.setAiApproved(k, v)}
                label={`Allow AI facilitator to use ${SHARED_LABEL[k].toLowerCase()}`}
              />
            </div>
          ))}
        </Card>

        <Card className="grid content-start gap-4 md:col-span-2" tint="lilac">
          <div>
            <h2 className="text-lg font-bold">Active AI memory</h2>
            <p className="text-sm text-ink/80">
              Exact items the AI facilitator currently holds about you. Private onboarding notes and comfort check-ins never appear here.
            </p>
          </div>
          {memory.length === 0 ? (
            <EmptyState
              title="AI memory is empty"
              body="Turn on an approval toggle above only if you want the facilitator to reference that field."
            />
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {memory.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 rounded-2xl bg-surface p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold break-words">{m.text}</p>
                    <p className="text-xs text-muted">{m.source}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      actions.deleteMemory(m.id);
                      toast.push({ title: 'Removed from AI memory.' });
                    }}
                    className="min-h-11 shrink-0 rounded-pill px-3 text-sm font-semibold text-ink hover:bg-tint-cream"
                    aria-label={`Delete memory: ${m.text}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="grid content-start gap-4 md:col-span-2">
          <h2 className="text-lg font-bold">Your Social Circle</h2>
          {hasActiveCircle ? (
            <>
              <p className="text-sm text-muted">
                Active: <strong>{activeCircle.name}</strong>. Leaving takes one tap with no reason required.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="ghost" onClick={() => nav(`/circle/${activeCircle.id}`)}>Open my Circle</Button>
                <Button variant="danger-soft" onClick={() => leaveWithUndo(toast, (to, o) => nav(to, o))}>Leave Circle</Button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {leftCircle ? 'You have left your previous Circle.' : 'You are not in an active Circle yet.'}
              </p>
              <Button variant="ghost" onClick={() => nav('/circle/reveal')}>Check Circle status</Button>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
