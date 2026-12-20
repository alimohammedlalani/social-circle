import { actions, getState } from '../../state/store';
import { SCRIPT_MESSAGES } from './fixtures';

/**
 * Scripted Circle: three demo members chat with real reply threading, and the AI
 * posts an icebreaker and starts a round (only while facilitation allows it).
 * Runs once, when the Circle has only its seed message.
 */
export function startCircleScript(): () => void {
  const initial = getState();
  if (initial.messages.length > 1 || initial.leftCircle) return () => {};
  const activeId = initial.activeCircleId;
  const timers: number[] = [];
  const ids = new Map<string, string>();
  const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

  const canRun = () => {
    const s = getState();
    return !s.leftCircle && s.activeCircleId === activeId;
  };

  at(1600, () => {
    if (!canRun()) return;
    const s1 = SCRIPT_MESSAGES[0];
    if (getState().blockedIds.includes(s1.from)) return;
    actions.addMessage({ senderType: 'user', senderId: s1.from, parentId: null, content: s1.text });
    const msgs = getState().messages;
    ids.set(s1.id, msgs[msgs.length - 1]?.id ?? '');
  });
  at(3800, () => {
    if (!canRun()) return;
    const s2 = SCRIPT_MESSAGES[1];
    if (getState().blockedIds.includes(s2.from)) return;
    actions.addMessage({ senderType: 'user', senderId: s2.from, parentId: ids.get('s1') ?? null, content: s2.text });
  });
  at(5600, () => {
    if (!canRun()) return;
    const s3 = SCRIPT_MESSAGES[2];
    if (getState().blockedIds.includes(s3.from)) return;
    actions.addMessage({ senderType: 'user', senderId: s3.from, parentId: ids.get('s1') ?? null, content: s3.text });
  });
  at(7800, () => {
    if (!canRun()) return;
    actions.postAi('Quick question for everyone: what is one photo you liked this month? One line is plenty.');
  });
  at(10000, () => {
    if (!canRun() || getState().activity) return;
    actions.startActivity('reciprocal_intro', 'ai');
  });
  return () => timers.forEach((t) => window.clearTimeout(t));
}
