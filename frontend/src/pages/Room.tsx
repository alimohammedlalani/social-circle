import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AppShell } from '../components/layout/AppShell';
import { FloatingDock } from '../components/layout/FloatingDock';
import { ChatView } from '../components/circle/ChatView';
import { ActivityPanel } from '../components/circle/ActivityPanel';
import { StageTrack } from '../components/circle/StageTrack';
import { IndependenceRing } from '../components/circle/IndependenceRing';
import { leaveWithUndo } from '../components/circle/leave';
import { ArcField } from '../components/brand/ArcField';
import { Avatar, Button, Card, DemoTag, EmptyState, Modal, Pill, Toggle, useToast } from '../components/ui';
import { actions, facilitationLevel, STAGES, stageIndex, useStore, voiceUnlocked } from '../state/store';
import { startCircleScript } from '../api/mock/circleSim';
import { CIRCLE_ID, DEMO_BY_ID } from '../api/mock/fixtures';
import { isDemoMode } from '../api/client';
import { WsTransport, type ConnectionState } from '../api/chatTransport';
import { useCircleDetail, useCircleMutations, useCurrentUser } from '../api/queries';
import type { ChatMessage } from '../api/types';
import { gsap, reducedMotion, EASE } from '../lib/motion/gsap';
import { useLenisLock } from '../lib/motion/lenis';

const CATEGORIES = ['harassment', 'spam', 'unsafe', 'off-topic', 'other'];
type Panel = 'chat' | 'activity' | 'members';

/** Dynamic Circle room driven by route ID, unified Circle record, and real turn/policy state. */
export default function Room() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const circles = useStore((s) => s.circles);
  const messages = useStore((s) => s.messages);
  const activity = useStore((s) => s.activity);
  const week = useStore((s) => s.clockWeek);
  const blocked = useStore((s) => s.blockedIds);
  const leftCircle = useStore((s) => s.leftCircle);
  const comfort = useStore((s) => s.comfort);
  const comfortAdjusted = useStore((s) => s.comfortAdjusted);
  const ackd = useStore((s) => s.stageAcknowledged) >= 3;

  const [panel, setPanel] = useState<Panel>('chat');
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState<{ msg: ChatMessage | null } | null>(null);
  const [report, setReport] = useState<ChatMessage | null>(null);
  const [reportCat, setReportCat] = useState('harassment');
  const [reportNote, setReportNote] = useState('');
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const [wsState, setWsState] = useState<ConnectionState>('connecting');
  const transportRef = useRef<WsTransport | null>(null);
  const queryClient = useQueryClient();
  const circleMutations = useCircleMutations(id);
  const liveCircleQuery = useCircleDetail(id);
  const currentUserQuery = useCurrentUser();
  useLenisLock(!!menu || !!report);

  const liveCircle = !isDemoMode ? liveCircleQuery.data : undefined;
  const circle = liveCircle
    ? {
        id: liveCircle.id,
        name: liveCircle.name,
        memberIds: liveCircle.members.map((m) => m.user_id),
        sharedInterests: liveCircle.shared_interests,
        explanation: liveCircle.brief_text ?? '',
        status: liveCircle.status as 'forming' | 'ready' | 'active' | 'ended',
        scheduleLabel: liveCircle.start_at,
        focusTopic: undefined as string | undefined,
        createdAt: Date.now(),
      }
    : circles[id];
  const effectiveWeek = liveCircle?.week ?? week;
  const level = liveCircle?.facilitation_level ?? facilitationLevel(effectiveWeek);
  const stage = stageIndex(effectiveWeek);
  const unlocked = voiceUnlocked(effectiveWeek);

  // Connect WsTransport in live mode; seed local scripted Circle in demo mode.
  const hasDemoCircle = isDemoMode && Boolean(circles[id]);
  useEffect(() => {
    if (isDemoMode) {
      if (id === CIRCLE_ID || hasDemoCircle) {
        actions.seedCircle(id);
        return startCircleScript();
      }
      return undefined;
    }
    if (!id) return undefined;
    const transport = new WsTransport(id);
    transportRef.current = transport;
    const stop = transport.connect(
      (event) => {
        if (event.type === 'message' && event.message) {
          const incoming = event.message;
          setLiveMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
        } else if (event.type === 'activity_updated') {
          void queryClient.invalidateQueries({ queryKey: ['circles', id, 'activity'] });
        } else if (
          event.type === 'stage_changed' ||
          event.type === 'member_joined' ||
          event.type === 'member_left'
        ) {
          void queryClient.invalidateQueries({ queryKey: ['circles'] });
        }
      },
      (state) => setWsState(state),
    );
    return () => {
      stop();
      transportRef.current = null;
    };
  }, [id, hasDemoCircle, queryClient]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Demo members take their turn after a short pause (respecting blocked members).
  useEffect(() => {
    if (!isDemoMode || !activity || activity.status !== 'active') return;
    const turn = activity.turns[activity.currentIndex];
    if (!turn || turn.state !== 'pending' || turn.memberId === 'me') return;
    if (blocked.includes(turn.memberId)) return;
    const t = window.setTimeout(() => actions.demoTurn(), 3000);
    return () => window.clearTimeout(t);
  }, [activity, blocked]);

  const closeReport = () => {
    setReport(null);
    setReportCat('harassment');
    setReportNote('');
  };

  if (leftCircle || circle?.status === 'ended') {
    return (
      <AppShell>
        <Card className="mx-auto grid max-w-lg gap-4 text-center">
          <p className="text-sm text-muted">{circle ? `${circle.name} closed` : 'Circle closed'}</p>
          <h1 className="text-2xl font-bold">Explore another Circle</h1>
          <p className="text-muted">Thanks for being part of it. Explore communities or check when a new Circle is ready.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => nav('/communities')}>Explore communities</Button>
            <Button variant="ghost" onClick={() => nav('/circle/reveal')}>Circle status</Button>
          </div>
        </Card>
      </AppShell>
    );
  }

  if (!isDemoMode && liveCircleQuery.isLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted">Loading your Circle…</p>
      </AppShell>
    );
  }

  if (!circle) {
    return (
      <AppShell>
        <EmptyState
          title="Circle not found"
          body="This Circle does not exist or is not active yet."
          action={<Button variant="ghost" onClick={() => nav('/circle/reveal')}>Check Circle status</Button>}
        />
      </AppShell>
    );
  }

  const leave = () => {
    setMenu(null);
    if (!isDemoMode) {
      circleMutations.leave.mutate(undefined, {
        onSuccess: () => nav('/circle/left', { replace: true }),
        onError: (err) => toast.push({ title: err.message, tone: 'error' }),
      });
      return;
    }
    leaveWithUndo(toast, (to, o) => nav(to, o));
  };

  const visibleMemberIds = circle.memberIds.filter((mid) => mid === 'me' || !blocked.includes(mid));
  const openSeats = Math.max(0, 6 - circle.memberIds.length);
  const displayedMessages = isDemoMode ? messages : liveMessages;

  const activityPanel = (
    <Card className="grid gap-4">
      <h2 className="text-sm font-semibold text-muted">Activity</h2>
      <ActivityPanel activity={activity} messages={displayedMessages} circleId={id} />
    </Card>
  );

  const membersPanel = (
    <Card className="grid gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-muted">Members</h2>
        <span className="text-xs text-muted">
          {circle.memberIds.length} joined{openSeats > 0 ? ` · ${openSeats} open` : ''}
        </span>
      </div>
      <ul className="grid gap-2.5">
        {liveCircle
          ? liveCircle.members
              .filter((m) => !blocked.includes(m.user_id))
              .map((m) => {
                const isMe = m.user_id === currentUserQuery.data?.user.id;
                const interests = Array.isArray(m.shared?.interests) ? (m.shared.interests as string[]).slice(0, 2) : [];
                return (
                  <li key={m.user_id} className="flex flex-col items-start gap-1">
                    <span className="flex items-center gap-2">
                      <Avatar name={isMe ? 'You' : m.first_name || 'Member'} size={32} />
                      <span className="font-semibold">{isMe ? 'You' : m.first_name || 'Member'}</span>
                      {m.is_demo && <DemoTag />}
                    </span>
                    {interests.length > 0 && (
                      <span className="flex flex-wrap gap-1 pl-10">
                        {interests.map((t) => (
                          <span key={t} className="whitespace-nowrap rounded-pill bg-tint-cream px-2 py-0.5 text-xs">{t}</span>
                        ))}
                      </span>
                    )}
                  </li>
                );
              })
          : visibleMemberIds.map((mid) => {
              if (mid === 'me') {
                return (
                  <li key="me" className="flex items-center gap-2">
                    <Avatar name="You" size={32} />
                    <span className="font-semibold">You</span>
                  </li>
                );
              }
              const m = DEMO_BY_ID[mid];
              if (!m) return null;
              const ms = m.shared ?? {};
              return (
                <li key={m.id} className="flex flex-col items-start gap-1">
                  <span className="flex items-center gap-2">
                    <Avatar name={m.firstName} size={32} />
                    <span className="font-semibold">{m.firstName}</span>
                    {m.isDemo && <DemoTag />}
                  </span>
                  {ms.interests && (
                    <span className="flex flex-wrap gap-1 pl-10">
                      {m.interests.slice(0, 2).map((t) => (
                        <span key={t} className="whitespace-nowrap rounded-pill bg-tint-cream px-2 py-0.5 text-xs">{t}</span>
                      ))}
                    </span>
                  )}
                </li>
              );
            })}
      </ul>
    </Card>
  );

  const comfortCard = (
    <Card tint="lilac" className="grid gap-3">
      <h2 className="text-sm font-semibold">A quiet check-in</h2>
      <p className="text-sm">How is this week feeling? Only you see this. Your answer adjusts only your own experience.</p>
      {comfort === null ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Comfort 1 to 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              onClick={() => actions.setComfort(n)}
              className="grid h-11 w-11 place-items-center rounded-pill bg-surface font-semibold hover:bg-white"
            >
              {n}
            </button>
          ))}
        </div>
      ) : comfortAdjusted ? (
        <p className="text-sm">Thanks. We will suggest smaller, quieter formats for you.</p>
      ) : (
        <p className="text-sm">Thanks for sharing. Nothing changes for you.</p>
      )}
    </Card>
  );

  const stageCard = (
    <Card className="grid gap-4">
      <p className="text-sm font-semibold" aria-live="polite">Week {effectiveWeek + 1} · {STAGES[stage]}</p>
      <StageTrack index={stage} />
      <IndependenceRing level={level} size={140} />
      {effectiveWeek >= 5 && (
        <Link
          to={`/circle/${circle.id}/continue`}
          className="inline-flex min-h-11 items-center justify-center rounded-pill bg-ink px-5 text-sm font-semibold text-white"
        >
          Week 5 decision
        </Link>
      )}
    </Card>
  );

  const connectionLabel = !online
    ? 'Offline — drafts stay saved until reconnected'
    : isDemoMode
      ? 'Local demo room'
      : wsState === 'connected'
        ? 'Live connected'
        : wsState === 'reconnecting'
          ? 'Reconnecting…'
          : wsState === 'connecting'
            ? 'Connecting…'
            : 'Offline';

  const handleSend = (content: string, parentId: string | null) => {
    if (isDemoMode) {
      actions.sendMessage(content, parentId);
      return;
    }
    const clientMsgId = `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    void transportRef.current?.sendMessage(content, parentId, clientMsgId).then((created) => {
      if (created) {
        setLiveMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      }
    }).catch((err: unknown) => {
      toast.push({ title: err instanceof Error ? err.message : 'Message failed to send.', tone: 'error' });
    });
  };

  return (
    <AppShell hideBottomNav>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px] lg:gap-6">
        <section aria-labelledby="room-h" className="flex min-w-0 flex-col gap-3">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold text-muted">
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${online ? 'bg-brand-amber' : 'bg-muted'}`} />
                {connectionLabel}
              </p>
              <h1 id="room-h" className="text-2xl font-bold md:text-3xl">{circle.name}</h1>
              {circle.focusTopic && <p className="text-xs font-medium text-muted">Focus: {circle.focusTopic}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(isDemoMode || liveCircle?.members.some((m) => m.is_demo)) && (
                <Pill className="bg-tint-cream">Includes demo members</Pill>
              )}
              <Pill>Week {effectiveWeek + 1}</Pill>
              <Button variant="ghost" onClick={() => setMenu({ msg: null })} className="min-h-11">
                Circle options
              </Button>
            </div>
          </header>

          {unlocked && !ackd && <UnlockMoment onDismiss={() => actions.ackMilestone()} />}

          <div className="flex min-h-[55dvh] flex-col rounded-card bg-bg/60 p-3 md:p-4 lg:h-[calc(100dvh-230px)] lg:min-h-0">
            <ChatView
              messages={displayedMessages}
              onSend={handleSend}
              online={online}
              currentUserId={currentUserQuery.data?.user.id ?? 'me'}
              onSafety={(m) => setMenu({ msg: m })}
            />
          </div>

          <p className="text-xs text-muted">Chat is text-first. Voice notes are opt-in and only available after the Circle unlocks them.</p>
        </section>

        <aside aria-label="Circle panels" className="hidden min-w-0 flex-col gap-4 lg:flex">
          {stageCard}
          {activityPanel}
          {membersPanel}
          {comfortCard}
        </aside>
      </div>

      {/* Mobile: floating dock with bottom sheets */}
      <FloatingDock<Panel>
        items={[
          { id: 'chat', label: 'Chat' },
          { id: 'activity', label: 'Activity' },
          { id: 'members', label: 'Members' },
        ]}
        active={panel}
        onChange={(p) => {
          if (p === 'chat') {
            setPanel('chat');
            setSheet(false);
          } else {
            setPanel(p);
            setSheet(true);
          }
        }}
      />
      <Modal
        open={sheet && panel !== 'chat'}
        onClose={() => { setSheet(false); setPanel('chat'); }}
        title={panel === 'activity' ? 'Activity' : 'Members'}
        sheet
      >
        <div className="grid gap-4">
          {panel === 'activity' ? activityPanel : membersPanel}
          {stageCard}
          {comfortCard}
        </div>
      </Modal>

      {/* Clearly separated safety and Circle actions */}
      <Modal
        open={!!menu && !report}
        onClose={() => setMenu(null)}
        title={menu?.msg ? 'Message options' : 'Circle options'}
      >
        <div className="grid gap-3">
          {menu?.msg ? (
            <>
              <p className="text-sm text-muted">Choose an action for this message. Reports go to a human moderator.</p>
              <Button variant="ghost" onClick={() => { setReport(menu.msg); setMenu(null); }}>
                Report this message
              </Button>
              {menu.msg.senderId && menu.msg.senderId !== 'me' && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    const targetId = menu.msg?.senderId;
                    if (!targetId) return;
                    if (!isDemoMode) {
                      circleMutations.block.mutate(targetId, {
                        onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                      });
                    }
                    actions.blockUser(targetId);
                    toast.push({ title: 'Blocked. Their messages are hidden for you.' });
                    setMenu(null);
                  }}
                >
                  Block this member
                </Button>
              )}
            </>
          ) : (
            <p className="text-sm text-muted">You can leave any time with no reason required. To report a message, use the ⋯ button on that message.</p>
          )}
          <Button variant="danger-soft" onClick={leave}>Leave this Circle</Button>
        </div>
      </Modal>

      <Modal open={!!report} onClose={closeReport} title="Report a message">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!report) return;
            if (!isDemoMode) {
              const numericMsg = Number(report.id);
              circleMutations.report.mutate(
                {
                  category: reportCat,
                  note: reportNote || undefined,
                  target_user_id: report.senderId ?? undefined,
                  target_message_id: Number.isFinite(numericMsg) ? numericMsg : undefined,
                  circle_id: circle.id,
                },
                {
                  onSuccess: () => toast.push({ title: 'Report received. A moderator will review it.' }),
                  onError: (err) => toast.push({ title: err.message, tone: 'error' }),
                },
              );
            } else {
              actions.fileReport(report.id, reportCat, reportNote, report.senderId, circle.name);
              toast.push({ title: 'Report submitted for human moderation.' });
            }
            closeReport();
          }}
        >
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-semibold">Category</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <label
                  key={c}
                  className={`min-h-11 cursor-pointer rounded-pill border px-4 py-2 text-sm font-medium ${
                    reportCat === c ? 'border-ink bg-ink text-white' : 'border-line bg-surface'
                  }`}
                >
                  <input type="radio" name="cat" value={c} checked={reportCat === c} onChange={() => setReportCat(c)} className="sr-only" />
                  {c}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor="rnote" className="text-sm font-semibold">Notes for moderator (optional)</label>
          <textarea
            id="rnote"
            data-lenis-prevent
            rows={3}
            value={reportNote}
            onChange={(e) => setReportNote(e.target.value)}
            className="w-full rounded-2xl border border-line bg-surface p-3"
          />
          <div className="flex gap-2">
            <Button type="submit">Submit report</Button>
            <Button variant="ghost" onClick={closeReport}>Cancel</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

/** Milestone banner. Voice is opt-in and honestly labelled in demo mode without fake silent audio. */
function UnlockMoment({ onDismiss }: { onDismiss: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const voiceOn = useStore((s) => s.voiceOptIn);

  useEffect(() => {
    if (reducedMotion()) return;
    const tl = gsap.timeline();
    tl.fromTo('.unlock-ring', { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: EASE.enter, stagger: 0.1 }, 0)
      .fromTo('.unlock-voice', { scale: 0 }, { scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, 0.35);
    return () => {
      tl.kill();
    };
  }, []);

  return (
    <div ref={root} role="region" aria-label="Milestone" className="relative overflow-hidden rounded-card text-ink">
      <ArcField variant="soft" className="rounded-card" drift={false}>
        <div className="relative grid gap-4 p-5 md:p-6">
          <div className="flex items-center gap-4">
            <div className="relative grid h-14 w-14 shrink-0 place-items-center">
              <span className="unlock-ring absolute inset-0 rounded-full border-2 border-white" aria-hidden="true" />
              <span className="unlock-ring absolute inset-2 rounded-full border-2 border-white/80" aria-hidden="true" />
              <span className="unlock-voice relative text-xl" aria-hidden="true">🎙</span>
            </div>
            <div>
              <p className="text-sm font-semibold">Milestone unlocked</p>
              <p className="text-sm">Optional voice notes are unlocked for members who opt in. Text always remains available.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Toggle checked={voiceOn} onChange={(v) => actions.toggleVoice(v)} label="Opt in to voice notes" />
            <span className="text-sm font-medium">{voiceOn ? 'Opted in to voice' : 'Text only'}</span>
          </div>
          {voiceOn && (
            <div className="rounded-2xl bg-surface p-4 text-sm text-muted">
              <p className="font-semibold text-ink">Voice recording unavailable in local demo</p>
              <p className="mt-1">Real audio upload requires backend media storage. You will never be shown fake silent recordings.</p>
            </div>
          )}
          <Button onClick={onDismiss} className="justify-self-start" variant="ghost">Got it</Button>
        </div>
      </ArcField>
    </div>
  );
}
