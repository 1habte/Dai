import { io, Socket } from "socket.io-client";
import { supabase } from "./supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

// Same pattern as apps/customer/lib/socket.ts — one shared connection,
// screens join/leave rooms rather than each opening their own socket.
let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(API_URL, {
      transports: ["websocket"],
      autoConnect: true,
      auth: (cb) => {
        supabase.auth.getSession().then(({ data }) => cb({ token: data.session?.access_token }));
      },
    });
  }
  return socket;
}
