import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChatMessage } from '../../api/types';
import { AiPill, Avatar, Button, DemoTag } from '../ui';
import { DEMO_BY_ID } from '../../api/mock/fixtures';
import { actions, useStore } from '../../state/store';
import { gsap, reducedMotion, EASE } from '../../lib/motion/gsap';

const nameOf = (id: string | null, firstName?: string | null, currentUserId = 'me') =>
  id === currentUserId || id === 'me'
    ? 'You'
    : firstName || (id ? DEMO_BY_ID[id]?.firstName ?? 'Member' : 'Member');
const isDemo = (id: string | null) => !!id && !!DEMO_BY_ID[id];

interface ChatViewProps {
  messages: ChatMessage[];
  onSafety: (m: ChatMessage) => void;
  online?: boolean;
  readOnly?: boolean;
  onSend?: (content: string, parentId: string | null) => void;
  sending?: boolean;
  currentUserId?: string;
}

/** Chat list with direct-reply grouping, smart scroll preservation, and offline draft safety. */
export function ChatView({ messages, onSafety, online = true, readOnly = false, onSend, sending = false, currentUserId = 'me' }: ChatViewProps) {
  const blocked = useStore((s) => s.blockedIds);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [showJump, setShowJump] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const lastAnnouncement = useRef('');

  const visible = useMemo(
    () => messages.filter((m) => !(m.senderId && blocked.includes(m.senderId))),
    [messages, blocked],
  );
  const byId = useMemo(() => Object.fromEntries(messages.map((m) => [m.id, m])), [messages]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottom.current = distance < 80;
    if (stickToBottom.current) setShowJump(false);
  };

  const jumpToLatest = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    stickToBottom.current = true;
    setShowJump(false);
  };

  useEffect(() => {
    const el = listRef.current;
    if (!el || visible.length === 0) return;
    const latest = visible[visible.length - 1];
    if (latest) {
      lastAnnouncement.current = `${latest.senderType === 'ai' ? 'AI facilitator' : nameOf(latest.senderId, latest.senderFirstName, currentUserId)}: ${latest.content}`;
    }
    if (stickToBottom.current || latest?.senderId === 'me' || latest?.senderId === currentUserId) {
      el.scrollTop = el.scrollHeight;
      setShowJump(false);
      const lastEl = el.lastElementChild;
      if (lastEl && !reducedMotion()) {
        gsap.fromTo(lastEl, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.25, ease: EASE.enterSoft });
      }
    } else {
      setShowJump(true);
    }
  }, [visible, currentUserId]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (!online) {
      setSendError('You appear offline. Your draft is saved—try sending again when connected.');
      return;
    }
    setSendError('');
    if (onSend) onSend(text, replyTo?.id ?? null);
    else actions.sendMessage(text, replyTo?.id ?? null);
    setDraft('');
    setReplyTo(null);
    stickToBottom.current = true;
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {/* Announces only the latest message instead of re-reading the entire chat log */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {lastAnnouncement.current}
      </span>

      <div
        ref={listRef}
        onScroll={onScroll}
        data-lenis-prevent
        role="log"
        aria-label="Circle chat"
        className="scrollbar-none flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-1 pb-4"
      >
        {visible.length === 0 && (
          <p className="py-8 text-center text-sm text-muted">No messages yet. Say hi to start the conversation.</p>
        )}
        {visible.map((m) => {
          if (m.senderType === 'system') {
            return (
              <p key={m.id} className="py-2 text-center text-xs font-medium text-muted">
                {m.content}
              </p>
            );
          }
          const parent = m.parentId ? byId[m.parentId] : null;
          const isBlocked = (msg: ChatMessage) => !!msg.senderId && blocked.includes(msg.senderId);
          if (m.senderType === 'ai') {
            return (
              <div key={m.id} className="max-w-[92%] rounded-card bg-ai p-4 text-ai-ink md:max-w-[80%]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <AiPill />
                  <button
                    type="button"
                    onClick={() => onSafety(m)}
                    aria-label="Message options"
                    className="min-h-11 min-w-11 rounded-pill text-muted hover:text-ink"
                  >
                    ⋯
                  </button>
                </div>
                {parent && <Quote parent={parent} hidden={isBlocked(parent)} />}
                <p className="text-base leading-relaxed text-ai-ink">{m.content}</p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setReplyTo(m)}
                    className="mt-2 min-h-11 text-sm font-semibold text-ai-ink underline-offset-4 hover:underline"
                  >
                    Reply
                  </button>
                )}
              </div>
            );
          }
          const mine = m.senderId === 'me' || m.senderId === currentUserId;
          return (
            <div key={m.id} className={`flex max-w-[92%] gap-2 md:max-w-[80%] ${mine ? 'ml-auto flex-row-reverse' : ''}`}>
              {!mine && <Avatar name={nameOf(m.senderId, m.senderFirstName, currentUserId)} size={32} className="mt-5" />}
              <div className={`flex min-w-0 flex-col gap-1 ${mine ? 'items-end' : ''}`}>
                <div className={`flex items-center gap-2 text-xs text-muted ${mine ? 'justify-end' : ''}`}>
                  <span className="font-semibold text-ink">{nameOf(m.senderId, m.senderFirstName, currentUserId)}</span>
                  {isDemo(m.senderId) && <DemoTag />}
                </div>
                <div className={`rounded-card border border-line/60 p-3 shadow-soft ${mine ? 'bg-tint-cream' : 'bg-surface'} ${parent ? 'border-l-4 border-l-brand-amber' : ''}`}>
                  {parent && <Quote parent={parent} hidden={isBlocked(parent)} />}
                  <p className="text-base leading-relaxed">{m.content}</p>
                </div>
                <div className={`flex gap-1 ${mine ? 'justify-end' : ''}`}>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setReplyTo(m)}
                      className="min-h-11 rounded-pill px-3 text-sm font-semibold text-muted hover:text-ink"
                    >
                      Reply
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSafety(m)}
                    aria-label="Message options"
                    className="min-h-11 min-w-11 rounded-pill text-muted hover:text-ink"
                  >
                    ⋯
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showJump && (
        <button
          type="button"
          onClick={jumpToLatest}
          className="absolute bottom-24 left-1/2 z-10 min-h-11 -translate-x-1/2 rounded-pill bg-ink px-4 text-xs font-semibold text-white shadow-lift"
        >
          New messages ↓
        </button>
      )}

      {!readOnly && (
        <form
          className="mt-2 flex flex-col gap-2 rounded-card border border-line bg-surface p-3 shadow-soft"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {replyTo && (
            <div className="flex items-center justify-between gap-2 rounded-pill bg-tint-blue px-3 py-1 text-sm">
              <span className="truncate">
                Replying to {replyTo.senderType === 'ai' ? 'AI facilitator' : nameOf(replyTo.senderId, replyTo.senderFirstName, currentUserId)}: {replyTo.content}
              </span>
              <button type="button" onClick={() => setReplyTo(null)} className="min-h-11 min-w-11 font-semibold" aria-label="Cancel reply">
                ✕
              </button>
            </div>
          )}
          {sendError && <p role="alert" className="px-2 text-xs text-red-700">{sendError}</p>}
          <div className="flex items-end gap-2">
            <label htmlFor="composer" className="sr-only">Message your Circle</label>
            <textarea
              id="composer"
              data-lenis-prevent
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (sendError) setSendError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              placeholder="Say something to your Circle"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-bg px-4 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            />
            <Button type="submit" disabled={!draft.trim() || sending} className="shrink-0">
              {sending ? 'Sending…' : 'Send'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function Quote({ parent, hidden }: { parent: ChatMessage; hidden: boolean }) {
  return (
    <div className="mb-2 rounded-2xl bg-white/70 px-3 py-2 text-xs text-muted">
      {hidden ? (
        <span>A message from a blocked member is hidden.</span>
      ) : (
        <>
          <span className="font-semibold text-ink">{parent.senderType === 'ai' ? 'AI facilitator' : nameOf(parent.senderId, parent.senderFirstName)}</span>: {parent.content.slice(0, 70)}
          {parent.content.length > 70 ? '…' : ''}
        </>
      )}
    </div>
  );
}
