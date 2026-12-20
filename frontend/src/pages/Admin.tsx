import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button, Card, DemoTag, EmptyState, Modal, Pill, Tabs, useToast } from '../components/ui';
import { actions, facilitationLevel, STAGES, stageIndex, useStore } from '../state/store';
import { IndependenceRing } from '../components/circle/IndependenceRing';
import { isDemoMode } from '../api/client';
import { useAdminMutations, useAdminReports, useCurrentUser } from '../api/queries';
import type { AdminReport } from '../api/types';

/** Moderator console: queue, matching trigger, and preview/commit demo clock (never spams week transitions while dragging). */
function AdminConsole() {
  const toast = useToast();
  const demoReports = useStore((s) => s.adminReports);
  const liveReportsQuery = useAdminReports();
  const adminMutations = useAdminMutations();
  const week = useStore((s) => s.clockWeek);
  const matching = useStore((s) => s.matchResult);
  const storedCircleId = useStore((s) => s.activeCircleId);
  const circles = useStore((s) => s.circles);
  const [liveCircle, setLiveCircle] = useState<{ id: string; name: string } | null>(null);
  const activeCircleId = liveCircle?.id ?? storedCircleId;

  const reports: AdminReport[] = isDemoMode
    ? demoReports
    : (liveReportsQuery.data ?? []).map((r) => ({
        id: r.id,
        category: (r.category as AdminReport['category']) ?? 'other',
        preview: r.note ?? 'Reported item',
        circle: r.circle_id ?? 'Circle',
        status: (r.status as AdminReport['status']) ?? 'open',
        triage: r.triage
          ? {
              category: r.triage.category,
              severity: (r.triage.severity as 'low' | 'medium' | 'high') ?? 'low',
              rationale: r.triage.rationale,
            }
          : null,
      }));

  const [filter, setFilter] = useState('open');
  const [confirmReset, setConfirmReset] = useState(false);
  const [previewWeek, setPreviewWeek] = useState<number>(week);

  const shown = reports.filter((r) => filter === 'all' || r.status === filter);
  const level = facilitationLevel(previewWeek);
  const activeCircle = activeCircleId ? circles[activeCircleId] : undefined;

  const commitWeek = (nextWeek: number) => {
    setPreviewWeek(nextWeek);
    if (nextWeek !== week) {
      if (!isDemoMode && activeCircleId && nextWeek > week) {
        adminMutations.advanceClock.mutate(
          { circle_id: activeCircleId, weeks: nextWeek - week },
          {
            onSuccess: (res) => {
              actions.setClockWeek(nextWeek);
              toast.push({ title: `Advanced to Week ${nextWeek + 1} (${res.event_status}).` });
            },
            onError: (err) => toast.push({ title: err.message, tone: 'error' }),
          },
        );
        return;
      }
      actions.setClockWeek(nextWeek);
      toast.push({ title: `Clock set to Week ${nextWeek + 1} (${STAGES[stageIndex(nextWeek)]}).` });
    }
  };

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-muted">
            Admin {isDemoMode && <DemoTag />}
          </p>
          <h1 className="font-display text-display-md font-bold">Moderation and demo clock</h1>
        </div>
        {isDemoMode && (
          <Link to="/demo" className="inline-flex min-h-11 items-center rounded-pill px-4 text-sm font-semibold underline-offset-4 hover:underline">
            Demo script
          </Link>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <section aria-labelledby="queue-h" className="grid content-start gap-4" data-lenis-prevent>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="queue-h" className="text-lg font-bold">Moderator queue</h2>
            <Tabs
              label="Report filter"
              active={filter}
              onChange={setFilter}
              tabs={[
                { id: 'open', label: 'Open' },
                { id: 'resolved', label: 'Resolved' },
                { id: 'dismissed', label: 'Dismissed' },
                { id: 'all', label: 'All' },
              ]}
            />
          </div>
          {shown.length === 0 && <EmptyState title="Nothing here" body="No reports match this filter." />}
          <ul className="grid gap-3">
            {shown.map((r) => (
              <li key={r.id}>
                <ReportRow
                  r={r}
                  onResolve={(st) => {
                    if (isDemoMode) {
                      actions.resolveReport(r.id, st);
                      toast.push({ title: st === 'resolved' ? 'Report resolved.' : 'Report dismissed.' });
                      return;
                    }
                    adminMutations.resolveReport.mutate(
                      { report_id: r.id, status: st },
                      {
                        onSuccess: () => toast.push({ title: st === 'resolved' ? 'Report resolved.' : 'Report dismissed.' }),
                        onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                      },
                    );
                  }}
                />
              </li>
            ))}
          </ul>
        </section>

        <aside className="grid content-start gap-4">
          <Card className="grid gap-3">
            <h2 className="text-lg font-bold">Matching</h2>
            <p className="text-sm text-muted">Runs the deterministic matcher on the cohort. Intention compatibility, availability, language, and overlaps are enforced.</p>
            <Button
              disabled={adminMutations.runMatching.isPending}
              onClick={() => {
                if (isDemoMode) {
                  const r = actions.runMatching();
                  toast.push({ title: `${r.status === 'formed' ? 'Circle formed' : 'Still forming'}.` });
                  return;
                }
                adminMutations.runMatching.mutate(undefined, {
                  onSuccess: (created) => {
                    if (created[0]) {
                      setLiveCircle({ id: created[0].id, name: created[0].name });
                    }
                    toast.push({ title: `Matching finished: ${created.length} Circle${created.length === 1 ? '' : 's'} created.` });
                  },
                  onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                });
              }}
            >
              {adminMutations.runMatching.isPending ? 'Running…' : 'Run matching'}
            </Button>
            {matching && (
              <div className="grid gap-2 text-sm">
                <Pill className="justify-self-start">{matching.status === 'formed' ? 'Circle formed' : 'Still forming'}</Pill>
                <p className="text-muted">{matching.explanation}</p>
                {matching.excluded.length > 0 && (
                  <p className="text-xs text-muted">Excluded: {matching.excluded.map((e) => `${e.id}: ${e.reason}`).join('; ')}.</p>
                )}
              </div>
            )}
          </Card>

          <Card className="grid gap-4" tint="cream">
            <h2 className="text-lg font-bold">Demo clock</h2>
            <p className="text-sm">Preview a week with the slider, then apply to update the Circle stage without duplicate messages.</p>
            <label htmlFor="clock" className="text-sm font-semibold">
              Preview: Week {previewWeek + 1} · {STAGES[stageIndex(previewWeek)]}
            </label>
            <input
              id="clock"
              type="range"
              min={0}
              max={5}
              step={1}
              value={previewWeek}
              onChange={(e) => setPreviewWeek(Number(e.target.value))}
              className="stc-range w-full"
              aria-valuetext={`Week ${previewWeek + 1}, ${STAGES[stageIndex(previewWeek)]}, facilitation level ${level}`}
            />
            <div className="flex flex-wrap gap-2">
              <Button disabled={previewWeek === week} onClick={() => commitWeek(previewWeek)}>
                Apply Week {previewWeek + 1}
              </Button>
              {previewWeek !== week && (
                <Button variant="ghost" onClick={() => setPreviewWeek(week)}>Reset slider</Button>
              )}
            </div>
            <div className="flex justify-center">
              <IndependenceRing level={level} size={130} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  const ok = actions.tickFacilitator();
                  toast.push({
                    title: ok
                      ? 'Facilitator posted a rotation invite.'
                      : 'Facilitator is silent at level 0. Members run it.',
                  });
                }}
              >
                Tick facilitator
              </Button>
              {!isDemoMode && (
                <Button
                  variant="ghost"
                  disabled={adminMutations.fillCohort.isPending}
                  onClick={() => {
                    adminMutations.fillCohort.mutate(undefined, {
                      onSuccess: (res) => toast.push({ title: `Added ${res.added} demo member(s) (${res.slots_joined}/6).` }),
                      onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                    });
                  }}
                >
                  {adminMutations.fillCohort.isPending ? 'Filling…' : 'Fill forming cohort'}
                </Button>
              )}
              <Button variant="danger-soft" onClick={() => setConfirmReset(true)}>Reset demo</Button>
            </div>
            <p className="text-xs text-muted">
              Active Circle: {activeCircle ? activeCircle.name : 'None formed yet'}. Current committed week: {week + 1}.
            </p>
          </Card>
        </aside>
      </div>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset demo state?">
        <div className="grid gap-4">
          <p className="text-sm text-muted">This clears all local demo accounts, messages, notes, and Circle state in this browser.</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger-soft"
              disabled={adminMutations.resetDemo.isPending}
              onClick={() => {
                if (isDemoMode) {
                  actions.resetDemo();
                  window.location.assign('/');
                  return;
                }
                adminMutations.resetDemo.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmReset(false);
                    toast.push({ title: 'Demo database reset to baseline dataset.' });
                  },
                  onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                });
              }}
            >
              {adminMutations.resetDemo.isPending ? 'Resetting…' : 'Reset demo'}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}

function ReportRow({ r, onResolve }: { r: AdminReport; onResolve: (s: 'resolved' | 'dismissed') => void }) {
  return (
    <Card className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Pill>{r.category}</Pill>
        <span className="text-xs text-muted">{r.circle} · {r.status}</span>
        {r.messageId && <span className="text-xs text-muted">Message: {r.messageId}</span>}
      </div>
      <p className="text-sm">{r.preview}</p>
      {r.triage && (
        <div className="rounded-2xl bg-ai p-3 text-sm text-ai-ink">
          <p className="font-semibold">AI suggestion only. A human decides.</p>
          <p>Category: {r.triage.category}. Severity: {r.triage.severity}. {r.triage.rationale}</p>
        </div>
      )}
      {r.status === 'open' && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onResolve('resolved')}>Resolve</Button>
          <Button variant="ghost" onClick={() => onResolve('dismissed')}>Dismiss</Button>
        </div>
      )}
    </Card>
  );
}

/** Admin gate: the console is only rendered for a signed-in moderator. */
export default function Admin() {
  const isModerator = useStore((s) => s.isModerator);
  const meQuery = useCurrentUser();
  const isLiveAdmin = !isDemoMode && !!meQuery.data?.flags?.is_admin;

  if (!isDemoMode && meQuery.isLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted">Checking moderator permissions…</p>
      </AppShell>
    );
  }
  if (!isModerator && !isLiveAdmin) {
    return (
      <AppShell>
        <EmptyState
          title="Moderator access required"
          body="The moderation queue is only available to signed-in moderators."
          action={<Link to="/communities" className="inline-flex min-h-11 items-center font-semibold underline">Back to communities</Link>}
        />
      </AppShell>
    );
  }
  return <AdminConsole />;
}
