import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SEED_PROJECTS } from './mock/fixtures';
import { allCommunities, allThreads, allReplies, allProjects, useStore } from '../state/store';
import type { Community, Reply, Thread, ProjectPost } from './types';
import { api, isDemoMode } from './client';

/* Mock client. Each call resolves after a short delay so skeletons and loading states are real. */
const latency = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const tints: Community['tint'][] = ['blue', 'cream', 'mint', 'lilac', 'peach'];
type ApiCommunity = { id: string; name: string; description: string; interest_tags: string[]; is_demo: boolean; joined: boolean };
type ApiThread = { id: string; community_id: string; author_id: string; title: string; body: string; pinned: boolean; kind: string; created_at: string };
type ApiReply = { id: string; thread_id: string; author_id: string; body: string; helped_asker: boolean; created_at: string };
type ApiProject = { id: string; community_id: string; author_id: string; title: string; looking_for: string[] };
const mapCommunity = (item: ApiCommunity, index: number): Community => ({ id: item.id, name: item.name, description: item.description, tags: item.interest_tags, tint: tints[index % tints.length]!, isDemo: item.is_demo, joined: item.joined });
const mapThread = (item: ApiThread): Thread => ({ id: item.id, communityId: item.community_id, authorId: item.author_id, title: item.title, body: item.body, pinnedNewHere: item.pinned || item.kind === 'new_here', createdAt: Date.parse(item.created_at) });
const mapReply = (item: ApiReply): Reply => ({ id: item.id, threadId: item.thread_id, authorId: item.author_id, body: item.body, helpedAsker: item.helped_asker, createdAt: Date.parse(item.created_at) });
const mapProject = (item: ApiProject): ProjectPost => ({ id: item.id, communityId: item.community_id, authorId: item.author_id, title: item.title, lookingFor: item.looking_for });

export function useCommunities() {
  const accountId = useStore((s) => s.accountId);
  const extraIds = useStore((s) => s.communitiesExtra.map((c) => c.id).join(','));
  return useQuery<Community[]>({
    queryKey: ['communities', isDemoMode ? accountId : 'live', extraIds],
    queryFn: async () => {
      if (isDemoMode) { await latency(150); return allCommunities(); }
      return (await api<ApiCommunity[]>('/communities')).map(mapCommunity);
    },
    staleTime: isDemoMode ? 0 : 30_000,
  });
}

export function useThreads(communityId?: string) {
  const accountId = useStore((s) => s.accountId);
  const extraIds = useStore((s) => s.extraThreads.map((t) => t.id).join(','));
  const blockedKey = useStore((s) => [...s.blockedIds].sort().join(','));
  return useQuery<Thread[]>({
    queryKey: ['threads', isDemoMode ? accountId : 'live', communityId ?? 'all', extraIds, blockedKey],
    queryFn: async () => {
      if (isDemoMode) {
        await latency(120);
        const blocked = blockedKey ? blockedKey.split(',') : [];
        return allThreads().filter((t) => !blocked.includes(t.authorId) && (!communityId || t.communityId === communityId));
      }
      if (!communityId) return [];
      return (await api<ApiThread[]>(`/communities/${communityId}/threads`)).map(mapThread);
    },
  });
}

export function useThread(threadId?: string) {
  const accountId = useStore((s) => s.accountId);
  const extraIds = useStore((s) => s.extraThreads.map((t) => t.id).join(','));
  return useQuery<Thread>({
    queryKey: ['thread', isDemoMode ? accountId : 'live', threadId ?? 'none', extraIds], enabled: !!threadId,
    queryFn: async () => {
      if (isDemoMode) {
        const item = allThreads().find((thread) => thread.id === threadId);
        if (!item) throw new Error('Thread not found');
        return item;
      }
      return mapThread(await api<ApiThread>(`/threads/${threadId}`));
    },
  });
}

export function useReplies(threadId?: string) {
  const accountId = useStore((s) => s.accountId);
  const extraIds = useStore((s) => s.extraReplies.filter((r) => r.threadId === threadId).map((r) => r.id).join(','));
  const blockedKey = useStore((s) => [...s.blockedIds].sort().join(','));
  return useQuery<Reply[]>({
    queryKey: ['replies', isDemoMode ? accountId : 'live', threadId ?? 'none', extraIds, blockedKey],
    queryFn: async () => {
      if (isDemoMode) {
        await latency(100);
        const blocked = blockedKey ? blockedKey.split(',') : [];
        return allReplies().filter((r) => r.threadId === threadId && !blocked.includes(r.authorId));
      }
      return (await api<ApiReply[]>(`/threads/${threadId}/replies`)).map(mapReply);
    },
    enabled: !!threadId,
  });
}

export function useProjects(communityId?: string) {
  const accountId = useStore((s) => s.accountId);
  const extraIds = useStore((s) => s.projectsExtra.map((p) => `${p.id}:${p.status ?? 'open'}`).join(','));
  return useQuery<ProjectPost[]>({
    queryKey: ['projects', isDemoMode ? accountId : 'live', communityId ?? 'all', extraIds],
    queryFn: async () => {
      if (isDemoMode) { await latency(120); return allProjects().filter((p) => !communityId || p.communityId === communityId); }
      if (!communityId) return [];
      return (await api<ApiProject[]>(`/communities/${communityId}/projects`)).map(mapProject);
    },
  });
}

export { SEED_PROJECTS };

export function useCommunityMutations() {
  const client = useQueryClient();
  const refresh = (communityId?: string) => {
    void client.invalidateQueries({ queryKey: ['communities'] });
    if (communityId) {
      void client.invalidateQueries({ queryKey: ['threads'] });
      void client.invalidateQueries({ queryKey: ['projects'] });
    }
  };
  return {
    join: useMutation({ mutationFn: (id: string) => api<void>(`/communities/${id}/join`, { method: 'POST' }), onSuccess: () => refresh() }),
    leave: useMutation({ mutationFn: (id: string) => api<void>(`/communities/${id}/leave`, { method: 'POST' }), onSuccess: () => refresh() }),
    createCommunity: useMutation({ mutationFn: (payload: { name: string; description: string; interest_tags: string[] }) => api<ApiCommunity>('/communities', { method: 'POST', body: JSON.stringify(payload) }), onSuccess: () => refresh() }),
    createThread: useMutation({ mutationFn: (payload: { communityId: string; title: string; body: string }) => api<ApiThread>(`/communities/${payload.communityId}/threads`, { method: 'POST', body: JSON.stringify({ title: payload.title, body: payload.body, kind: 'discussion' }) }), onSuccess: (_data, variables) => refresh(variables.communityId) }),
    createProject: useMutation({ mutationFn: (payload: { communityId: string; title: string; lookingFor: string[] }) => api<ApiProject>(`/communities/${payload.communityId}/projects`, { method: 'POST', body: JSON.stringify({ title: payload.title, looking_for: payload.lookingFor }) }), onSuccess: (_data, variables) => refresh(variables.communityId) }),
  };
}

type ApiThanks = { id: string; from_user: string; to_user: string; note: string };
export function useRepliesMutations(threadId: string) {
  const client = useQueryClient();
  return {
    reply: useMutation({ mutationFn: (body: string) => api<ApiReply>(`/threads/${threadId}/replies`, { method: 'POST', body: JSON.stringify({ body }) }), onSuccess: () => void client.invalidateQueries({ queryKey: ['replies'] }) }),
    helped: useMutation({ mutationFn: (replyId: string) => api<void>(`/replies/${replyId}/helped`, { method: 'POST' }), onSuccess: () => void client.invalidateQueries({ queryKey: ['replies'] }) }),
    thanks: useMutation({ mutationFn: (payload: { to_user: string; note: string; ref_id: string }) => api<ApiThanks>('/thanks', { method: 'POST', body: JSON.stringify({ ...payload, ref_type: 'reply' }) }), onSuccess: () => void client.invalidateQueries({ queryKey: ['notes'] }) }),
  };
}

export function useNotes() {
  return useQuery({ queryKey: ['notes', 'received'], queryFn: () => api<ApiThanks[]>('/me/notes') });
}

export function useSentNotes() {
  return useQuery({ queryKey: ['notes', 'sent'], queryFn: () => api<ApiThanks[]>('/me/notes/sent') });
}

export function useCurrentUser() {
  return useQuery({ queryKey: ['me'], queryFn: () => api<{ user: { id: string; display_name: string }; profile: { goal: string } | null; flags: Record<string, boolean> }>('/me'), retry: false });
}

export interface ApiFormingResponse {
  status: string;
  slots_joined: number;
  target_size: number;
  start_at: string;
  members: { user_id: string; shared: Record<string, unknown> }[];
}

export interface ApiCircleDetail {
  id: string;
  cohort_id: string;
  name: string;
  language: string;
  shared_interests: string[];
  brief_text: string | null;
  status: string;
  start_at: string;
  week?: number;
  stage?: number;
  facilitation_level?: number;
  members: { user_id: string; first_name?: string; is_demo?: boolean; shared: Record<string, unknown> }[];
}

export function useCircleDetail(circleId: string) {
  return useQuery<ApiCircleDetail>({
    queryKey: ['circles', 'detail', circleId],
    queryFn: () => api<ApiCircleDetail>(`/circles/${circleId}`),
    enabled: !isDemoMode && !!circleId,
    retry: false,
  });
}

export function useFormingCircle() {
  return useQuery<ApiFormingResponse>({
    queryKey: ['circles', 'forming'],
    queryFn: () => api<ApiFormingResponse>('/circles/forming'),
    enabled: !isDemoMode,
    retry: false,
  });
}

export function useMyCircles() {
  return useQuery<ApiCircleDetail[]>({
    queryKey: ['circles', 'me'],
    queryFn: () => api<ApiCircleDetail[]>('/circles/me'),
    enabled: !isDemoMode,
    retry: false,
  });
}

export function useAdminReports() {
  return useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: () => api<{ id: string; category: string; note: string | null; circle_id: string | null; status: string; triage: { category: string; severity: string; rationale: string } | null }[]>('/admin/reports'),
    enabled: !isDemoMode,
    retry: false,
  });
}

export function useAdminMutations() {
  const client = useQueryClient();
  return {
    runMatching: useMutation({
      mutationFn: () => api<ApiCircleDetail[]>('/admin/matching/run', { method: 'POST' }),
      onSuccess: () => {
        void client.invalidateQueries({ queryKey: ['circles'] });
      },
    }),
    advanceClock: useMutation({
      mutationFn: (payload: { circle_id: string; weeks: number }) =>
        api<{ circle_id: string; event_status: string; event_type: string; permitted_action: string }>(
          '/admin/clock/advance',
          { method: 'POST', body: JSON.stringify(payload) },
        ),
      onSuccess: () => {
        void client.invalidateQueries({ queryKey: ['circles'] });
      },
    }),
    resolveReport: useMutation({
      mutationFn: (payload: { report_id: string; status: 'resolved' | 'dismissed'; outcome?: string }) =>
        api(`/admin/reports/${payload.report_id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: payload.status, outcome: payload.outcome ?? null }),
        }),
      onSuccess: () => {
        void client.invalidateQueries({ queryKey: ['admin', 'reports'] });
      },
    }),
    resetDemo: useMutation({
      mutationFn: () => api<{ status: string }>('/admin/demo/reset', { method: 'POST' }),
      onSuccess: () => {
        void client.invalidateQueries();
      },
    }),
    fillCohort: useMutation({
      mutationFn: () => api<{ added: number; slots_joined: number }>('/admin/demo/fill-cohort', { method: 'POST' }),
      onSuccess: () => {
        void client.invalidateQueries({ queryKey: ['circles'] });
      },
    }),
  };
}

export interface ApiActivityTurn {
  id: string;
  user_id: string;
  first_name: string;
  order_no: number;
  responded: boolean;
  response: string | null;
  reply_to_turn_id: string | null;
}

export interface ApiActivity {
  id: string;
  circle_id: string;
  type: 'intro_round' | 'interest_question' | 'paired' | string;
  title: string;
  prompt: string;
  status: 'active' | 'completed' | string;
  initiated_by: 'ai' | 'member' | string;
  quorum: number;
  responded_count: number;
  current_turn_user_id: string | null;
  current_turn_first_name: string | null;
  is_my_turn: boolean;
  my_state: 'pending' | 'responded' | 'skipped';
  turns: ApiActivityTurn[];
}

export interface ApiCurrentActivityResponse {
  activity: ApiActivity | null;
  can_create_member_led: boolean;
}

export function useCurrentActivity(circleId: string) {
  return useQuery<ApiCurrentActivityResponse>({
    queryKey: ['circles', circleId, 'activity'],
    queryFn: () => api<ApiCurrentActivityResponse>(`/circles/${circleId}/activities/current`),
    enabled: !isDemoMode && !!circleId,
    retry: false,
  });
}

export function useCircleMutations(circleId: string) {
  const client = useQueryClient();
  return {
    leave: useMutation({
      mutationFn: () => api(`/circles/${circleId}/leave`, { method: 'POST' }),
      onSuccess: () => void client.invalidateQueries({ queryKey: ['circles'] }),
    }),
    optIn: useMutation({
      mutationFn: (voice: boolean) =>
        api(`/circles/${circleId}/optin`, { method: 'POST', body: JSON.stringify({ voice }) }),
    }),
    continuation: useMutation({
      mutationFn: (continue_circle: boolean) =>
        api(`/circles/${circleId}/continuation`, {
          method: 'POST',
          body: JSON.stringify({ continue_circle }),
        }),
      onSuccess: () => void client.invalidateQueries({ queryKey: ['circles'] }),
    }),
    report: useMutation({
      mutationFn: (payload: { category: string; note?: string; target_user_id?: string; target_message_id?: number; circle_id?: string }) =>
        api('/reports', { method: 'POST', body: JSON.stringify(payload) }),
    }),
    block: useMutation({
      mutationFn: (blocked_id: string) =>
        api('/blocks', { method: 'POST', body: JSON.stringify({ blocked_id }) }),
    }),
    unblock: useMutation({
      mutationFn: (blocked_id: string) =>
        api(`/blocks/${blocked_id}`, { method: 'DELETE' }),
    }),
    createActivity: useMutation({
      mutationFn: (payload: { type: string; title: string; prompt: string }) =>
        api<ApiActivity>(`/circles/${circleId}/activities`, {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      onSuccess: () => void client.invalidateQueries({ queryKey: ['circles', circleId, 'activity'] }),
    }),
    takeTurn: useMutation({
      mutationFn: (payload: { activity_id: string; response: string; reply_to_turn_id?: string | null }) =>
        api<ApiActivity>(`/activities/${payload.activity_id}/turn`, {
          method: 'POST',
          body: JSON.stringify({ response: payload.response, reply_to_turn_id: payload.reply_to_turn_id ?? null }),
        }),
      onSuccess: () => void client.invalidateQueries({ queryKey: ['circles', circleId, 'activity'] }),
    }),
    skipTurn: useMutation({
      mutationFn: (activity_id: string) =>
        api(`/activities/${activity_id}/skip`, { method: 'POST' }),
      onSuccess: () => void client.invalidateQueries({ queryKey: ['circles', circleId, 'activity'] }),
    }),
  };
}

type ApiMessage = { id: number; sender_type: 'user' | 'ai' | 'system'; sender_id: string | null; parent_id: number | null; content: string; created_at: string };
const mapMessage = (item: ApiMessage): import('./types').ChatMessage => ({ id: String(item.id), senderType: item.sender_type, senderId: item.sender_id, parentId: item.parent_id === null ? null : String(item.parent_id), content: item.content, createdAt: Date.parse(item.created_at) });
export function useCircleMessages(circleId?: string) {
  return useQuery({ queryKey: ['circle', circleId, 'messages'], enabled: !!circleId, queryFn: async () => {
    const page = await api<{ items: ApiMessage[] }>(`/circles/${circleId}/messages`);
    return page.items.map(mapMessage).reverse();
  } });
}
