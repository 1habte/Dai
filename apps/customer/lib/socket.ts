import { io, Socket } from "socket.io-client";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// A single shared connection for the whole app — screens join/leave rooms
// (see errand/[id]/index.tsx's "errand:join") rather than each opening their
// own socket. Created lazily so nothing connects until a screen actually
// needs live updates.
let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(API_URL, { transports: ["websocket"], autoConnect: true });
  }
  return socket;
}
