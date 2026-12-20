/* Hand-written to mirror BUILD_PACK sections 4.4 and 4.5. Mock and real client share these. */

export type SharedKey = 'interests' | 'college' | 'yearBand' | 'goal' | 'availability' | 'language';
export const SHARED_KEYS: SharedKey[] = ['interests', 'college', 'yearBand', 'goal', 'availability', 'language'];

export type Goal = 'friends' | 'study' | 'build' | 'hobbies';
export type TintName = 'blue' | 'cream' | 'mint' | 'lilac' | 'peach';

export interface Member {
  id: string;
  firstName: string;
  college: string;
  yearBand: string;
  language: string;
  goal: Goal;
  availability: string[];
  interests: string[];
  adjacent: string[];
  isDemo: boolean;
  /** Individual member's sharing preferences. One user's settings must never govern another user's visibility. */
  shared?: Partial<Record<SharedKey, boolean>>;
}

export interface Community {
  id: string;
  name: string;
  description: string;
  category?: string;
  tags: string[];
  tint: TintName;
  creatorId?: string;
  isDemo: boolean;
  /** Server-authoritative membership state; absent only in explicit demo mode. */
  joined?: boolean;
}

export interface Thread {
  id: string;
  communityId: string;
  title: string;
  body: string;
  authorId: string;
  pinnedNewHere: boolean;
  link?: string;
  createdAt: number;
}

export interface Reply {
  id: string;
  threadId: string;
  authorId: string;
  body: string;
  helpedAsker: boolean;
  createdAt: number;
}

export interface ProjectPost {
  id: string;
  communityId: string;
  title: string;
  description?: string;
  lookingFor: string[];
  authorId: string;
  interestedIds?: string[];
  status?: 'open' | 'circle_requested' | 'closed';
  createdAt?: number;
}

export type SenderType = 'user' | 'ai' | 'system';

export interface ChatMessage {
  id: string;
  senderType: SenderType;
  senderId: string | null;
  senderFirstName?: string | null;
  parentId: string | null;
  content: string;
  createdAt: number;
  status?: 'sent' | 'failed';
}

export interface ActivityTurn {
  memberId: string;
  state: 'pending' | 'responded' | 'passed';
  response?: string;
}

export interface Activity {
  id: string;
  title: string;
  prompt: string;
  template: 'reciprocal_intro' | 'shared_interest' | 'paired';
  initiatedBy: 'ai' | 'member';
  turns: ActivityTurn[];
  currentIndex: number;
  quorum: number;
  status: 'active' | 'complete';
  completedAt?: number;
}

export interface CircleRecord {
  id: string;
  name: string;
  memberIds: string[];
  sharedInterests: string[];
  explanation: string;
  status: 'forming' | 'ready' | 'active' | 'ended';
  scheduleLabel: string;
  focusTopic?: string;
  createdAt: number;
  endedAt?: number;
}

export interface ThanksNote {
  id: string;
  from: string;
  fromId?: string;
  to: string;
  toId?: string;
  note: string;
  read: boolean;
  createdAt?: number;
}

export interface AdminReport {
  id: string;
  category: 'harassment' | 'spam' | 'unsafe' | 'off-topic' | 'other';
  preview: string;
  circle: string;
  messageId?: string;
  senderId?: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt?: number;
  triage: { category: string; severity: 'low' | 'medium' | 'high'; rationale: string } | null;
}

export interface MemoryItem {
  id: string;
  text: string;
  source: string;
  scope?: 'circle' | 'ai_only';
}
