import { API_BASE_URL, api } from './client';
import type { ChatMessage } from './types';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export interface TransportEvent {
  type: 'message' | 'stage_changed' | 'activity_updated' | 'member_joined' | 'member_left' | 'typing';
  message?: ChatMessage;
  raw?: Record<string, unknown>;
}

export interface ChatTransport {
  connect(onEvent: (event: TransportEvent) => void, onState: (state: ConnectionState) => void): () => void;
  sendMessage(content: string, parentId: string | null, clientMsgId: string): Promise<ChatMessage | undefined>;
}

interface ApiChatMessage {
  id: number | string;
  sender_type: 'user' | 'ai' | 'system';
  sender_id: string | null;
  sender_first_name?: string | null;
  parent?: { id: number | string; content: string } | null;
  content: string;
  created_at: string;
}

function mapApiMessage(m: ApiChatMessage): ChatMessage {
  return {
    id: String(m.id),
    senderType: m.sender_type,
    senderId: m.sender_id,
    senderFirstName: m.sender_first_name ?? null,
    parentId: m.parent?.id != null ? String(m.parent.id) : null,
    content: m.content,
    createdAt: Date.parse(m.created_at) || Date.now(),
    status: 'sent',
  };
}

function wsUrl(circleId: string, afterId?: string): string {
  const qs = afterId ? `?after_id=${encodeURIComponent(afterId)}` : '';
  const base = API_BASE_URL
    ? API_BASE_URL.replace(/^http/i, 'ws')
    : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;
  return `${base}/circles/${encodeURIComponent(circleId)}/ws${qs}`;
}

/** Real WebSocket transport with HTTP backfill, ?after_id= reconnect, and idempotent client_msg_id. */
export class WsTransport implements ChatTransport {
  private ws: WebSocket | null = null;
  private lastMessageId: string | undefined;
  private closed = false;
  private reconnectTimer: number | undefined;

  constructor(private readonly circleId: string) {}

  connect(onEvent: (event: TransportEvent) => void, onState: (state: ConnectionState) => void): () => void {
    this.closed = false;
    let isReconnect = false;

    const backfill = async () => {
      try {
        const page = await api<{ items: ApiChatMessage[] }>(
          `/circles/${encodeURIComponent(this.circleId)}/messages?limit=50`,
        );
        const ordered = [...page.items].reverse();
        for (const raw of ordered) {
          const msg = mapApiMessage(raw);
          this.lastMessageId = msg.id;
          onEvent({ type: 'message', message: msg });
        }
      } catch {
        // Connection state handler reports offline/reconnecting.
      }
    };

    const openSocket = () => {
      if (this.closed) return;
      onState(isReconnect ? 'reconnecting' : 'connecting');
      const socket = new WebSocket(wsUrl(this.circleId, isReconnect ? this.lastMessageId : undefined));
      this.ws = socket;

      socket.onopen = () => {
        onState('connected');
      };

      socket.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data)) as Record<string, unknown>;
          const type = String(data.type ?? 'message');
          if (type === 'message') {
            const msg = mapApiMessage(data as unknown as ApiChatMessage);
            this.lastMessageId = msg.id;
            onEvent({ type: 'message', message: msg, raw: data });
          } else if (
            type === 'stage_changed' ||
            type === 'activity_updated' ||
            type === 'member_joined' ||
            type === 'member_left' ||
            type === 'typing'
          ) {
            onEvent({ type, raw: data });
          }
        } catch {
          // Ignore malformed event frames.
        }
      };

      socket.onerror = () => {
        onState('offline');
      };

      socket.onclose = () => {
        if (this.closed) return;
        isReconnect = true;
        onState('reconnecting');
        this.reconnectTimer = window.setTimeout(openSocket, 2500);
      };
    };

    void backfill().finally(openSocket);

    return () => {
      this.closed = true;
      if (this.reconnectTimer !== undefined) window.clearTimeout(this.reconnectTimer);
      this.ws?.close();
      this.ws = null;
    };
  }

  async sendMessage(content: string, parentId: string | null, clientMsgId: string): Promise<ChatMessage | undefined> {
    const payload = {
      type: 'message',
      content,
      parent_id: parentId ? Number(parentId) || null : null,
      client_msg_id: clientMsgId,
    };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return;
    }
    const created = await api<ApiChatMessage>(
      `/circles/${encodeURIComponent(this.circleId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({
          content,
          parent_id: payload.parent_id,
          client_msg_id: clientMsgId,
        }),
      },
    );
    return mapApiMessage(created);
  }
}
