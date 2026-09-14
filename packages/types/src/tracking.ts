/** Socket.io event payloads shared between backend and both mobile apps. */

export interface RunnerLocationUpdate {
  runnerId: string;
  errandId: string;
  lat: number;
  lng: number;
  timestamp: string;
}

export interface ErrandStatusUpdate {
  errandId: string;
  status: string;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  errandId: string;
  senderId: string;
  senderRole: "customer" | "runner";
  text?: string;
  attachmentUrl?: string;
  attachmentType?: "image" | "voice";
  /** Voice attachments only. */
  durationMs?: number;
  sentAt: string;
  readAt?: string | null;
  /** Client-generated, echoed back by the server on this same connection's
   *  broadcast only so the sender can reconcile its own optimistic bubble —
   *  never persisted, never meaningful to the other participant. */
  clientId?: string;
}

export interface ChatReadUpdate {
  errandId: string;
  /** The role that just read the other side's messages — those are what got marked read. */
  readerRole: "customer" | "runner";
  readAt: string;
}

export interface ChatDeleteRequest {
  errandId: string;
  messageId: string;
}

export interface ChatDeletedUpdate {
  errandId: string;
  messageId: string;
}

export const SOCKET_EVENTS = {
  RUNNER_LOCATION: "runner:location",
  ERRAND_STATUS: "errand:status",
  CHAT_MESSAGE: "chat:message",
  CHAT_READ: "chat:read",
  CHAT_DELETE: "chat:delete",
  CHAT_DELETED: "chat:deleted",
} as const;
