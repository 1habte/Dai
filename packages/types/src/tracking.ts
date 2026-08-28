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
  sentAt: string;
}

export const SOCKET_EVENTS = {
  RUNNER_LOCATION: "runner:location",
  ERRAND_STATUS: "errand:status",
  CHAT_MESSAGE: "chat:message",
} as const;
