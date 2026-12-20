import { useSyncExternalStore } from 'react';
import type {
  Activity,
  AdminReport,
  ChatMessage,
  CircleRecord,
  Community,
  Goal,
  MemoryItem,
  ProjectPost,
  Reply,
  SharedKey,
  ThanksNote,
  Thread,
} from '../api/types';
import { SHARED_KEYS } from '../api/types';
import { runMatcher, type MatchCandidate, type MatchResult } from '../services/matching';
import {
  ACTIVITY_TEMPLATES,
  CIRCLE_ID,
  CIRCLE_MEMBER_IDS,
  CIRCLE_NAME,
  COMMUNITIES,
  DEMO_BY_ID,
  DEMO_MEMBERS,
  SEED_ADMIN_REPORTS,
  SEED_MEMORY,
  SEED_MESSAGES,
  SEED_PROJECTS,
  SEED_REPLIES,
  SEED_THANKS_INBOX,
  SEED_THREADS,
} from '../api/mock/fixtures';

/* Demo state. Schema-versioned and account-scoped in localStorage so switching demo users never leaks data. */

export interface Me {
  firstName: string;
  college: string;
  yearBand: string;
  language: string;
  goal: Goal | '';
  availability: string[];
  interests: string[];
  adjacent: string[];
  shared: Record<SharedKey, boolean>;
  /** Explicit consent for AI facilitator context (separate from Circle-visible fields). */
  aiApproved: Record<SharedKey, boolean>;
}

export interface Picks {
  interests: string[];
  college: string;
  goal: Goal | '';
  availability: string[];
  language: string[];
  yearBand: string;
  freeText: string;
}

export interface State {
  schemaVersion: number;
  accountId: string;
  signedIn: boolean;
  isModerator: boolean;
  onboarded: boolean;
  picks: Picks;
  me: Me;
  joined: string[];
  communitiesExtra: Community[];
  answeredNewHere: string[];
  extraThreads: Thread[];
  extraReplies: Reply[];
  helped: string[];
  projectsExtra: ProjectPost[];
  projectIn: string[];
  projectCircleRequested: string[];
  thanksSent: ThanksNote[];
  thanksInbox: ThanksNote[];
  adminReports: AdminReport[];
  reportsFiled: { id: string; messageId: string; senderId?: string | null; category: string; note: string; createdAt: number }[];
  blockedIds: string[];
  leftCircle: boolean;
  memory: MemoryItem[];
  deletedMemoryIds: string[];
  comfort: number | null;
  comfortAdjusted: boolean;
  continuation: 'continue' | 'change_focus' | 'new_circle' | 'end' | null;
  clockWeek: number;
  announcedWeeks: number[];
  messages: ChatMessage[];
  activity: Activity | null;
  activityDone: number;
  voiceOptIn: boolean;
  voiceNotes: { id: string; durationSec: number }[];
  matchingRun: boolean;
  matchResult: MatchResult | null;
  activeCircleId: string | null;
  circles: Record<string, CircleRecord>;
  circleLeftAt: number | null;
  circleStatus: 'forming' | 'ready' | 'active' | 'ended';
  stageAcknowledged: number;
}

const SCHEMA_VERSION = 2;
const ACTIVE_ACCOUNT_KEY = 'stc-demo-active-account-v2';
const LEGACY_KEY = 'stc-demo-v1';
const stateKeyFor = (accountId: string) => `stc-demo-v2:${accountId}`;
const mailboxKeyFor = (recipientId: string) => `stc-demo-v2-mailbox:${recipientId}`;

/* Private by default: the student must opt in to every optional field. */
const DEFAULT_SHARED: Record<SharedKey, boolean> = {
  interests: false,
  college: false,
  yearBand: false,
  goal: false,
  availability: false,
  language: false,
};

function defaultPicks(): Picks {
  return { interests: [], college: '', goal: '', availability: [], language: [], yearBand: '', freeText: '' };
}

function defaultMe(firstName = 'Student'): Me {
  return {
    firstName,
    college: '',
    yearBand: '',
    language: '',
    goal: '',
    availability: [],
    interests: [],
    adjacent: [],
    shared: { ...DEFAULT_SHARED },
    aiApproved: { ...DEFAULT_SHARED },
  };
}

export function defaultState(accountId = 'default'): State {
  const isDefaultDemo = accountId === 'ananya';
  return {
    schemaVersion: SCHEMA_VERSION,
    accountId,
    signedIn: false,
    isModerator: false,
    onboarded: false,
    picks: defaultPicks(),
    me: defaultMe(isDefaultDemo ? 'Ananya' : 'Riya'),
    joined: isDefaultDemo ? ['c-film', 'c-music'] : [],
    communitiesExtra: [],
    answeredNewHere: [],
    extraThreads: [],
    extraReplies: [],
    helped: [],
    projectsExtra: [],
    projectIn: [],
    projectCircleRequested: [],
    thanksSent: [],
    thanksInbox: isDefaultDemo ? SEED_THANKS_INBOX.map((t) => ({ ...t })) : [],
    adminReports: isDefaultDemo ? SEED_ADMIN_REPORTS.map((r) => ({ ...r })) : [],
    reportsFiled: [],
    blockedIds: [],
    leftCircle: false,
    memory: SEED_MEMORY.map((m) => ({ ...m })),
    deletedMemoryIds: [],
    comfort: null,
    comfortAdjusted: false,
    continuation: null,
    clockWeek: 0,
    announcedWeeks: [0],
    messages: SEED_MESSAGES.map((m) => ({ ...m })),
    activity: null,
    activityDone: 0,
    voiceOptIn: false,
    voiceNotes: [],
    matchingRun: false,
    matchResult: null,
    activeCircleId: isDefaultDemo ? CIRCLE_ID : null,
    circles: isDefaultDemo
      ? {
          [CIRCLE_ID]: {
            id: CIRCLE_ID,
            name: CIRCLE_NAME,
            memberIds: [...CIRCLE_MEMBER_IDS, 'me'],
            sharedInterests: ['film photography', 'indie music'],
            explanation: 'Demo Circle seeded for preview.',
            status: 'active',
            scheduleLabel: 'Sat evening',
            createdAt: Date.now(),
          },
        }
      : {},
    circleLeftAt: null,
    circleStatus: isDefaultDemo ? 'active' : 'forming',
    stageAcknowledged: 0,
  };
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function mergeState(accountId: string, raw: Partial<State> | null): State {
  const base = defaultState(accountId);
  if (!raw || typeof raw !== 'object') return base;
  const picks: Picks = {
    ...base.picks,
    ...(raw.picks ?? {}),
    interests: Array.isArray(raw.picks?.interests) ? raw.picks.interests : [],
    availability: Array.isArray(raw.picks?.availability) ? raw.picks.availability : [],
    language: Array.isArray(raw.picks?.language) ? raw.picks.language : [],
    freeText: typeof raw.picks?.freeText === 'string' ? raw.picks.freeText : '',
  };
  const me: Me = {
    ...base.me,
    ...(raw.me ?? {}),
    availability: Array.isArray(raw.me?.availability) ? raw.me.availability : [],
    interests: Array.isArray(raw.me?.interests) ? raw.me.interests : [],
    adjacent: Array.isArray(raw.me?.adjacent) ? raw.me.adjacent : [],
    shared: { ...DEFAULT_SHARED, ...(raw.me?.shared ?? {}) },
    aiApproved: { ...DEFAULT_SHARED, ...(raw.me?.aiApproved ?? {}) },
  };
  return {
    ...base,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    accountId,
    picks,
    me,
    joined: Array.isArray(raw.joined) ? raw.joined : base.joined,
    communitiesExtra: Array.isArray(raw.communitiesExtra) ? raw.communitiesExtra : [],
    answeredNewHere: Array.isArray(raw.answeredNewHere) ? raw.answeredNewHere : [],
    extraThreads: Array.isArray(raw.extraThreads) ? raw.extraThreads : [],
    extraReplies: Array.isArray(raw.extraReplies) ? raw.extraReplies : [],
    helped: Array.isArray(raw.helped) ? raw.helped : [],
    projectsExtra: Array.isArray(raw.projectsExtra) ? raw.projectsExtra : [],
    projectIn: Array.isArray(raw.projectIn) ? raw.projectIn : [],
    projectCircleRequested: Array.isArray(raw.projectCircleRequested) ? raw.projectCircleRequested : [],
    thanksSent: Array.isArray(raw.thanksSent) ? raw.thanksSent : [],
    thanksInbox: Array.isArray(raw.thanksInbox) ? raw.thanksInbox : base.thanksInbox,
    adminReports: Array.isArray(raw.adminReports) ? raw.adminReports : base.adminReports,
    reportsFiled: Array.isArray(raw.reportsFiled) ? raw.reportsFiled : [],
    blockedIds: Array.isArray(raw.blockedIds) ? raw.blockedIds : [],
    memory: Array.isArray(raw.memory) ? raw.memory : base.memory,
    deletedMemoryIds: Array.isArray(raw.deletedMemoryIds) ? raw.deletedMemoryIds : [],
    announcedWeeks: Array.isArray(raw.announcedWeeks) ? raw.announcedWeeks : [0],
    messages: Array.isArray(raw.messages) ? raw.messages : base.messages,
    voiceNotes: Array.isArray(raw.voiceNotes) ? raw.voiceNotes : [],
    circles: raw.circles && typeof raw.circles === 'object' ? raw.circles : base.circles,
  };
}

function readMailbox(accountId: string): ThanksNote[] {
  if (typeof localStorage === 'undefined') return [];
  const parsed = safeParse<ThanksNote[]>(localStorage.getItem(mailboxKeyFor(accountId)));
  return Array.isArray(parsed) ? parsed : [];
}

function writeMailbox(accountId: string, notes: ThanksNote[]): void {
  try {
    localStorage.setItem(mailboxKeyFor(accountId), JSON.stringify(notes));
  } catch {
    /* storage unavailable */
  }
}

function loadAccount(accountId: string): State {
  try {
    const parsed = safeParse<Partial<State>>(typeof localStorage !== 'undefined' ? localStorage.getItem(stateKeyFor(accountId)) : null);
    const merged = mergeState(accountId, parsed);
    // Merge any private notes delivered to this account's mailbox.
    const mailbox = readMailbox(accountId);
    if (mailbox.length > 0) {
      const seen = new Set(merged.thanksInbox.map((n) => n.id));
      for (const note of mailbox) {
        if (!seen.has(note.id)) merged.thanksInbox = [note, ...merged.thanksInbox];
      }
    }
    return merged;
  } catch {
    return defaultState(accountId);
  }
}

function loadInitial(): State {
  try {
    const active = typeof localStorage !== 'undefined' ? localStorage.getItem(ACTIVE_ACCOUNT_KEY) : null;
    if (active) return loadAccount(active);
    // Migrate legacy single-key demo state once if present.
    const legacy = safeParse<Partial<State>>(typeof localStorage !== 'undefined' ? localStorage.getItem(LEGACY_KEY) : null);
    if (legacy) {
      localStorage.removeItem(LEGACY_KEY);
      const id = 'default';
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, id);
      return mergeState(id, legacy);
    }
  } catch {
    /* ignore corrupt storage */
  }
  return defaultState('default');
}

let state: State = loadInitial();
const listeners = new Set<() => void>();

function emit(): void {
  try {
    localStorage.setItem(ACTIVE_ACCOUNT_KEY, state.accountId);
    localStorage.setItem(stateKeyFor(state.accountId), JSON.stringify(state));
  } catch {
    /* storage full or unavailable: demo still runs in memory */
  }
  listeners.forEach((l) => l());
}

export function getState(): State {
  return state;
}

function set(fn: (s: State) => State): void {
  state = fn(state);
  emit();
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => selector(state),
    () => selector(state),
  );
}

/* ---------- Derived: facilitation and stage (BUILD_PACK section 6, schedule only) ---------- */
export const CEILING: Record<number, number> = { 0: 3, 1: 3, 2: 2, 3: 1, 4: 0, 5: 0 };
export const STAGES = ['Forming', 'Familiarity', 'Common ground', 'Reciprocity', 'Ownership', 'Decision'] as const;
export const facilitationLevel = (week: number): number => CEILING[Math.min(Math.max(week, 0), 5)] ?? 0;
export const stageIndex = (week: number): number => Math.min(Math.max(week, 0), 5);
export const voiceUnlocked = (week: number): boolean => stageIndex(week) >= 2; // Stage 3 = Common ground

/** Build AI memory strictly from approved fields, respecting deletedMemoryIds. */
function syncMemory(me: Me, deletedIds: string[]): MemoryItem[] {
  const items: MemoryItem[] = [];
  const push = (id: string, text: string, source: string, scope: MemoryItem['scope']) => {
    if (!deletedIds.includes(id)) items.push({ id, text, source, scope });
  };
  if (me.aiApproved.interests && me.interests.length > 0) {
    push('mem-interests', `Interests: ${me.interests.join(', ')}`, 'Approved for AI facilitator (not automatically public)', 'ai_only');
  }
  if (me.aiApproved.goal && me.goal) {
    push('mem-goal', `Connection intention: ${me.goal}`, 'Approved for AI facilitator', 'ai_only');
  }
  if (me.aiApproved.college && me.college) {
    push('mem-college', `College: ${me.college}`, 'Approved for AI facilitator', 'ai_only');
  }
  if (me.aiApproved.yearBand && me.yearBand) {
    push('mem-year', `Year: ${me.yearBand}`, 'Approved for AI facilitator', 'ai_only');
  }
  if (me.aiApproved.language && me.language) {
    push('mem-lang', `Language: ${me.language}`, 'Approved for AI facilitator', 'ai_only');
  }
  if (me.aiApproved.availability && me.availability.length > 0) {
    push('mem-avail', `Availability: ${me.availability.join(', ')}`, 'Approved for AI facilitator', 'ai_only');
  }
  return items;
}

const CANNED: Record<string, string> = {
  ananya: 'I shot my first roll last month. Grainy, but I loved it.',
  rahul: 'I am building a small study-room finder. Would love feedback.',
  meera: 'I write a short poem every Sunday. It keeps me honest.',
  sneha: 'I picked up a cheap ukulele last week and learned three chords.',
  arjun: 'Trying to beat my friend at blitz chess without blundering my queen.',
  dev: 'Sketching wireframes for a tiny campus app during lunch breaks.',
  tanvi: 'Been collecting old postcards from train stations.',
};

const normalizeTag = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');

/* ---------- Actions ---------- */
export const actions = {
  signIn(firstName: string, accountId?: string, opts?: { onboarded?: boolean; moderator?: boolean }): void {
    const clean = firstName.replace(/[^a-zA-Z0-9 ]/g, '').trim();
    const name = clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Student';
    const id = accountId || name.toLowerCase().replace(/\s+/g, '-') || 'student';
    const loaded = loadAccount(id);
    state = {
      ...loaded,
      signedIn: true,
      isModerator: opts?.moderator ?? false,
      onboarded: opts?.onboarded ?? loaded.onboarded,
      me: { ...loaded.me, firstName: name },
    };
    emit();
  },
  signOut(): void {
    set((s) => ({ ...s, signedIn: false, isModerator: false }));
  },
  setPick<K extends keyof Picks>(key: K, value: Picks[K]): void {
    set((s) => ({ ...s, picks: { ...s.picks, [key]: value } }));
  },
  togglePickList(key: 'interests' | 'availability' | 'language', value: string, max?: number): void {
    set((s) => {
      const cur = s.picks[key];
      const has = cur.includes(value);
      if (!has && max !== undefined && cur.length >= max) return s;
      const next = has ? cur.filter((v) => v !== value) : [...cur, value];
      return { ...s, picks: { ...s.picks, [key]: next } };
    });
  },
  finishOnboarding(extraTags: string[]): void {
    set((s) => {
      const combined = [...s.picks.interests, ...extraTags].map(normalizeTag).filter(Boolean);
      const interests = Array.from(new Set(combined)).slice(0, 8);
      const me: Me = {
        ...s.me,
        // No fabricated defaults: anything the student skipped stays empty.
        college: s.picks.college,
        yearBand: s.picks.yearBand,
        language: s.picks.language.join(', '),
        goal: s.picks.goal,
        availability: s.picks.availability,
        interests,
        adjacent: [],
      };
      // Clear private transient free text after completion.
      const picks: Picks = { ...s.picks, freeText: '' };
      return {
        ...s,
        me,
        picks,
        onboarded: true,
        memory: syncMemory(me, s.deletedMemoryIds),
      };
    });
  },
  setShared(key: SharedKey, value: boolean): void {
    set((s) => {
      const me: Me = { ...s.me, shared: { ...s.me.shared, [key]: value } };
      return { ...s, me };
    });
  },
  setAiApproved(key: SharedKey, value: boolean): void {
    set((s) => {
      const me: Me = { ...s.me, aiApproved: { ...s.me.aiApproved, [key]: value } };
      const deletedMemoryIds = value ? s.deletedMemoryIds.filter((id) => !id.endsWith(key === 'interests' ? 'interests' : key === 'yearBand' ? 'year' : key === 'language' ? 'lang' : key === 'availability' ? 'avail' : key)) : s.deletedMemoryIds;
      return { ...s, me, deletedMemoryIds, memory: syncMemory(me, deletedMemoryIds) };
    });
  },
  setInterests(list: string[]): void {
    set((s) => {
      const clean = Array.from(new Set(list.map(normalizeTag).filter(Boolean))).slice(0, 8);
      const me: Me = { ...s.me, interests: clean };
      return { ...s, me, memory: syncMemory(me, s.deletedMemoryIds) };
    });
  },
  joinCommunity(id: string): void {
    set((s) => (s.joined.includes(id) ? s : { ...s, joined: [...s.joined, id] }));
  },
  leaveCommunity(id: string): void {
    set((s) => ({ ...s, joined: s.joined.filter((x) => x !== id) }));
  },
  answerNewHere(threadId: string): void {
    set((s) => (s.answeredNewHere.includes(threadId) ? s : { ...s, answeredNewHere: [...s.answeredNewHere, threadId] }));
  },
  createThread(communityId: string, title: string, body: string, link?: string): string {
    const id = `t-user-${Date.now()}`;
    set((s) => ({
      ...s,
      extraThreads: [
        ...s.extraThreads,
        { id, communityId, title, body, link: link || undefined, authorId: 'me', pinnedNewHere: false, createdAt: Date.now() },
      ],
    }));
    return id;
  },
  createCommunity(name: string, description: string, category = 'General', tags: string[] = []): string {
    const id = `c-user-${Date.now()}`;
    const community: Community = {
      id,
      name,
      description,
      category,
      tags: Array.from(new Set(tags.map(normalizeTag).filter(Boolean))).slice(0, 6),
      tint: 'peach',
      creatorId: state.accountId,
      isDemo: false,
    };
    set((s) => ({ ...s, communitiesExtra: [...s.communitiesExtra, community], joined: [...s.joined, id] }));
    return id;
  },
  addReply(threadId: string, body: string, authorId = 'me'): void {
    set((s) => ({
      ...s,
      extraReplies: [
        ...s.extraReplies,
        { id: `r-${authorId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, threadId, authorId, body, helpedAsker: false, createdAt: Date.now() },
      ],
    }));
  },
  demoSignIn(firstName: string, onboard: boolean, moderator = false): void {
    const accountId = moderator ? 'moderator' : firstName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'demo-user';
    const loaded = loadAccount(accountId);
    const shouldPreFill = onboard && !loaded.onboarded;
    const me: Me = shouldPreFill
      ? {
          ...loaded.me,
          firstName,
          college: 'Krishna Valley College',
          yearBand: '2nd year',
          language: 'English',
          goal: 'friends',
          availability: ['Sat evening'],
          interests: ['film photography', 'indie music'],
          adjacent: ['street photography'],
        }
      : { ...loaded.me, firstName };
    state = {
      ...loaded,
      signedIn: true,
      isModerator: moderator,
      onboarded: onboard ? true : loaded.onboarded,
      me,
      memory: syncMemory(me, loaded.deletedMemoryIds),
    };
    emit();
  },
  ackMilestone(): void {
    set((s) => ({ ...s, stageAcknowledged: 3 }));
  },
  markHelped(replyId: string): void {
    set((s) => (s.helped.includes(replyId) ? s : { ...s, helped: [...s.helped, replyId] }));
  },
  createProject(communityId: string, title: string, lookingFor: string[], description = ''): void {
    set((s) => ({
      ...s,
      projectsExtra: [
        ...s.projectsExtra,
        {
          id: `p-user-${Date.now()}`,
          communityId,
          title,
          description,
          lookingFor: Array.from(new Set(lookingFor.map(normalizeTag).filter(Boolean))).slice(0, 6),
          authorId: s.accountId,
          interestedIds: [s.accountId],
          status: 'open',
          createdAt: Date.now(),
        },
      ],
    }));
  },
  toggleProjectIn(id: string): void {
    set((s) => ({
      ...s,
      projectIn: s.projectIn.includes(id) ? s.projectIn.filter((x) => x !== id) : [...s.projectIn, id],
    }));
  },
  requestProjectCircle(id: string): void {
    set((s) => ({
      ...s,
      projectCircleRequested: s.projectCircleRequested.includes(id) ? s.projectCircleRequested : [...s.projectCircleRequested, id],
      projectsExtra: s.projectsExtra.map((p) => (p.id === id ? { ...p, status: 'circle_requested' } : p)),
    }));
  },
  /** Delivers a private thank-you note to the recipient's mailbox and records it in sender's sent list. */
  sendThanks(toId: string, toName: string, note: string): ThanksNote {
    const entry: ThanksNote = {
      id: `ty-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      from: state.me.firstName || 'Student',
      fromId: state.accountId,
      to: toName,
      toId,
      note: note.trim(),
      read: false,
      createdAt: Date.now(),
    };
    const normalizedRecipient = toId.toLowerCase();
    const existing = readMailbox(normalizedRecipient);
    writeMailbox(normalizedRecipient, [entry, ...existing]);
    set((s) => ({ ...s, thanksSent: [entry, ...s.thanksSent] }));
    return entry;
  },
  markThanksRead(id: string): void {
    set((s) => ({ ...s, thanksInbox: s.thanksInbox.map((t) => (t.id === id ? { ...t, read: true } : t)) }));
  },
  deleteMemory(id: string): void {
    set((s) => {
      const deletedMemoryIds = s.deletedMemoryIds.includes(id) ? s.deletedMemoryIds : [...s.deletedMemoryIds, id];
      return { ...s, deletedMemoryIds, memory: s.memory.filter((m) => m.id !== id) };
    });
  },
  setComfort(score: number): void {
    set((s) => ({ ...s, comfort: score, comfortAdjusted: score <= 2 }));
  },
  setContinuation(choice: NonNullable<State['continuation']>, focusTopic?: string): void {
    set((s) => {
      const cid = s.activeCircleId;
      const existing = cid ? s.circles[cid] : undefined;
      const nextCircles = { ...s.circles };
      if (cid && existing) {
        if (choice === 'end') {
          nextCircles[cid] = { ...existing, status: 'ended', endedAt: Date.now() };
        } else if (choice === 'change_focus') {
          nextCircles[cid] = { ...existing, status: 'active', focusTopic: focusTopic?.trim() || existing.focusTopic || 'New shared focus' };
        } else if (choice === 'continue') {
          nextCircles[cid] = { ...existing, status: 'active' };
        } else if (choice === 'new_circle') {
          nextCircles[cid] = { ...existing, status: 'ended', endedAt: Date.now() };
        }
      }
      return {
        ...s,
        continuation: choice,
        circles: nextCircles,
        circleStatus: choice === 'end' ? 'ended' : choice === 'new_circle' ? 'forming' : s.circleStatus,
        leftCircle: choice === 'end' ? true : s.leftCircle,
        circleLeftAt: choice === 'end' ? Date.now() : s.circleLeftAt,
        activeCircleId: choice === 'new_circle' ? null : s.activeCircleId,
        matchResult: choice === 'new_circle' ? null : s.matchResult,
      };
    });
  },

  /* Circle room */
  seedCircle(circleId?: string): void {
    set((s) => {
      const targetId = circleId || s.activeCircleId || CIRCLE_ID;
      const existing = s.circles[targetId];
      if (existing) {
        return { ...s, activeCircleId: targetId, circleStatus: existing.status === 'ended' ? 'ended' : 'active' };
      }
      if (targetId !== CIRCLE_ID) return s;
      return {
        ...s,
        activeCircleId: targetId,
        circleStatus: 'active',
        circles: {
          ...s.circles,
          [CIRCLE_ID]: {
            id: CIRCLE_ID,
            name: CIRCLE_NAME,
            memberIds: [...CIRCLE_MEMBER_IDS, 'me'],
            sharedInterests: ['film photography', 'indie music'],
            explanation: 'Demo Circle preview.',
            status: 'active',
            scheduleLabel: 'Sat evening',
            createdAt: Date.now(),
          },
        },
      };
    });
  },
  addMessage(m: Omit<ChatMessage, 'id' | 'createdAt'>): void {
    set((s) => ({
      ...s,
      messages: [...s.messages, { ...m, id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, createdAt: Date.now() }],
    }));
  },
  postAi(text: string, parentId: string | null = null): boolean {
    if (facilitationLevel(getState().clockWeek) === 0) return false; // level 0: AI stays silent
    actions.addMessage({ senderType: 'ai', senderId: null, parentId, content: text });
    return true;
  },
  postSystem(text: string): void {
    actions.addMessage({ senderType: 'system', senderId: null, parentId: null, content: text });
  },
  sendMessage(content: string, parentId: string | null): void {
    actions.addMessage({ senderType: 'user', senderId: 'me', parentId, content, status: 'sent' });
  },
  /** Deterministic policy gate: AI-initiated activities are blocked before mutating state when facilitation level is 0. */
  startActivity(template: Activity['template'], by: 'ai' | 'member'): boolean {
    if (by === 'ai' && facilitationLevel(getState().clockWeek) === 0) {
      return false;
    }
    const active = getState().activeCircleId;
    const circleMembers = active ? getState().circles[active]?.memberIds ?? [...CIRCLE_MEMBER_IDS, 'me'] : [...CIRCLE_MEMBER_IDS, 'me'];
    const blocked = getState().blockedIds;
    const eligibleMembers = circleMembers.filter((id) => id === 'me' || !blocked.includes(id));
    // Place the current student first so quorum never finishes before they get a turn.
    const ordered = eligibleMembers.includes('me')
      ? ['me', ...eligibleMembers.filter((id) => id !== 'me')]
      : eligibleMembers;
    if (ordered.length === 0) return false;
    const t = ACTIVITY_TEMPLATES[template];
    const quorum = Math.min(3, ordered.length);
    const act: Activity = {
      id: `a-${Date.now()}`,
      title: t.title,
      prompt: t.prompt,
      template,
      initiatedBy: by,
      turns: ordered.map((memberId) => ({ memberId, state: 'pending' as const })),
      currentIndex: 0,
      quorum,
      status: 'active',
    };
    set((s) => ({ ...s, activity: act }));
    if (by === 'ai') {
      actions.postAi(`Let us try a short round: ${t.title.toLowerCase()}. Each person takes one turn. Skipping is private and always fine.`);
    }
    return true;
  },
  /** Advance the active turn safely. Prevents double submission and skips already-completed participants. */
  advanceTurn(expectedMemberId?: string, response?: string): boolean {
    let advanced = false;
    set((s) => {
      const a = s.activity;
      if (!a || a.status !== 'active') return s;
      const cur = a.turns[a.currentIndex];
      if (!cur || cur.state !== 'pending') return s;
      if (expectedMemberId && cur.memberId !== expectedMemberId) return s;

      const turns = a.turns.map((t, i) =>
        i === a.currentIndex ? { ...t, state: response ? ('responded' as const) : ('passed' as const), response } : t,
      );
      const responded = turns.filter((t) => t.state === 'responded').length;
      const nextPending = turns.findIndex((t, i) => i > a.currentIndex && t.state === 'pending');
      const fallbackPending = nextPending !== -1 ? nextPending : turns.findIndex((t) => t.state === 'pending');
      const allDone = fallbackPending === -1;
      const complete = responded >= a.quorum || allDone;

      advanced = true;
      const activity: Activity = {
        ...a,
        turns,
        currentIndex: complete ? a.currentIndex : fallbackPending,
        status: complete ? 'complete' : 'active',
        completedAt: complete ? Date.now() : undefined,
      };
      return { ...s, activity, activityDone: complete ? s.activityDone + 1 : s.activityDone };
    });
    return advanced;
  },
  respondTurn(text: string, parentId: string | null = null): boolean {
    const clean = text.trim();
    const a = getState().activity;
    if (!a || !clean || a.status !== 'active') return false;
    const memberId = a.turns[a.currentIndex]?.memberId;
    if (!memberId) return false;
    if (!actions.advanceTurn(memberId, clean)) return false;
    if (memberId === 'me') actions.sendMessage(clean, parentId);
    else actions.addMessage({ senderType: 'user', senderId: memberId, parentId, content: clean });
    return true;
  },
  /** Private skip: the group sees nothing; the turn just passes. */
  skipTurn(): boolean {
    const a = getState().activity;
    if (!a || a.status !== 'active') return false;
    const memberId = a.turns[a.currentIndex]?.memberId;
    if (!memberId) return false;
    return actions.advanceTurn(memberId, undefined);
  },
  demoTurn(): boolean {
    const a = getState().activity;
    if (!a || a.status !== 'active') return false;
    const memberId = a.turns[a.currentIndex]?.memberId;
    if (!memberId || memberId === 'me') return false;
    const text = CANNED[memberId] ?? 'Sounds good.';
    if (!actions.advanceTurn(memberId, text)) return false;
    actions.addMessage({ senderType: 'user', senderId: memberId, parentId: null, content: text });
    return true;
  },
  toggleVoice(on: boolean): void {
    set((s) => ({ ...s, voiceOptIn: on }));
  },
  addVoiceNote(durationSec: number): void {
    // Blob URLs are never persisted in localStorage.
    set((s) => ({ ...s, voiceNotes: [...s.voiceNotes, { id: `v-${Date.now()}`, durationSec }] }));
    actions.addMessage({ senderType: 'user', senderId: 'me', parentId: null, content: `[Voice note, ${durationSec}s]` });
  },
  setClockWeek(week: number): void {
    const w = Math.min(Math.max(Math.round(week), 0), 5);
    const prev = getState().clockWeek;
    if (w === prev) return;
    const alreadyAnnounced = getState().announcedWeeks.includes(w);
    set((s) => ({
      ...s,
      clockWeek: w,
      announcedWeeks: alreadyAnnounced ? s.announcedWeeks : [...s.announcedWeeks, w],
    }));
    if (!alreadyAnnounced) {
      actions.postSystem(`Week ${w + 1}: ${STAGES[stageIndex(w)]}.`);
    }
  },
  tickFacilitator(): boolean {
    const week = getState().clockWeek;
    const level = facilitationLevel(week);
    if (level === 0) return false;
    const active = getState().activeCircleId;
    const members = (active ? getState().circles[active]?.memberIds : undefined)?.filter((id) => id !== 'me') ?? CIRCLE_MEMBER_IDS;
    const blocked = getState().blockedIds;
    const pool = members.filter((id) => !blocked.includes(id));
    if (pool.length === 0) return false;
    const nextIdx = getState().messages.filter((m) => m.senderType === 'ai').length;
    const next = pool[nextIdx % pool.length];
    const name = DEMO_BY_ID[next]?.firstName ?? 'someone';
    return actions.postAi(`Next up in our rotation: ${name}, would you like to start the next round? There is an easy way to pass.`);
  },
  fileReport(messageId: string, category: string, note: string, senderId?: string | null, circleName?: string): void {
    const createdAt = Date.now();
    const id = `rep-${createdAt}`;
    set((s) => ({
      ...s,
      reportsFiled: [...s.reportsFiled, { id: `rf-${createdAt}`, messageId, senderId, category, note, createdAt }],
      adminReports: [
        {
          id,
          category: (category as AdminReport['category']) ?? 'other',
          preview: note.trim() || 'Reported message',
          circle: circleName || (s.activeCircleId ? s.circles[s.activeCircleId]?.name ?? CIRCLE_NAME : CIRCLE_NAME),
          messageId,
          senderId,
          status: 'open',
          createdAt,
          triage: null,
        },
        ...s.adminReports,
      ],
    }));
  },
  resolveReport(id: string, status: 'resolved' | 'dismissed'): void {
    set((s) => ({ ...s, adminReports: s.adminReports.map((r) => (r.id === id ? { ...r, status } : r)) }));
  },
  blockUser(id: string): void {
    set((s) => (s.blockedIds.includes(id) ? s : { ...s, blockedIds: [...s.blockedIds, id] }));
  },
  leaveCircle(): void {
    set((s) => ({ ...s, leftCircle: true, circleLeftAt: Date.now() }));
  },
  undoLeave(): void {
    set((s) => ({ ...s, leftCircle: false, circleLeftAt: null }));
  },
  runMatching(): MatchResult {
    const me = state.me;
    const meReady = !!(me.goal && me.language && me.yearBand && me.availability.length);
    const pool: MatchCandidate[] = [
      ...DEMO_MEMBERS.map((m) => ({ ...m, goal: String(m.goal) })),
      ...(meReady
        ? [
            {
              id: 'me',
              firstName: me.firstName,
              college: me.college,
              yearBand: me.yearBand,
              language: me.language,
              goal: me.goal,
              availability: me.availability,
              interests: me.interests,
              adjacent: me.adjacent,
              isDemo: false,
            },
          ]
        : []),
    ];
    const result = runMatcher(pool);
    set((s) => {
      if (result.status === 'formed' && result.circleId) {
        const record: CircleRecord = {
          id: result.circleId,
          name: `Circle · ${result.sharedInterests[0] ?? 'New'}`,
          memberIds: result.members,
          sharedInterests: result.sharedInterests,
          explanation: result.explanation,
          status: 'ready',
          scheduleLabel: result.scheduleLabel ?? 'To be agreed',
          createdAt: result.ranAt,
        };
        return {
          ...s,
          matchResult: result,
          matchingRun: true,
          activeCircleId: result.circleId,
          circleStatus: 'ready',
          leftCircle: false,
          circles: { ...s.circles, [result.circleId]: record },
        };
      }
      return { ...s, matchResult: result, matchingRun: true, circleStatus: 'forming' };
    });
    return result;
  },
  resetDemo(): void {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('stc-demo-') || k === LEGACY_KEY)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    state = defaultState('default');
    listeners.forEach((l) => l());
  },
};

/* Projects and threads visible in the UI (seed + user-created). */
export function allCommunities(): Community[] {
  return [...COMMUNITIES, ...getState().communitiesExtra];
}
export function allThreads(): Thread[] {
  return [...SEED_THREADS, ...getState().extraThreads];
}
export function allReplies(): Reply[] {
  return [...SEED_REPLIES, ...getState().extraReplies];
}
export function allProjects(): ProjectPost[] {
  return [...SEED_PROJECTS, ...getState().projectsExtra];
}
export const SHARED_LABEL: Record<SharedKey, string> = {
  interests: 'Interests',
  college: 'College',
  yearBand: 'Year band',
  goal: 'Connection intention',
  availability: 'Availability',
  language: 'Language',
};
export { SHARED_KEYS };
