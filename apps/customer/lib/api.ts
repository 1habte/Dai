import { supabase } from "./supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
// The deployed backend is on Render's free tier, which spins down after 15
// minutes idle — the first request after a pause can take 30-60s to wake it
// back up. This used to be 25s, still short enough to abort a slow-but-
// working cold-start request right as it was about to succeed — the
// previous 10s -> 25s bump didn't actually reach the documented worst case.
const TIMEOUT_MS = 60000;

if (!API_URL) {
  throw new Error(
    "Missing EXPO_PUBLIC_API_URL — copy .env.example to .env and fill it in (your computer's LAN IP, not localhost — the phone can't reach your laptop's localhost).",
  );
}

async function authHeaders(): Promise<HeadersInit> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return {
    "Content-Type": "application/json",
    ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
  };
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.text();
    // Nest's error responses are JSON ({ message, error, statusCode }) — surface
    // the actual message (e.g. "Your account has been suspended") instead of
    // the raw JSON blob when it parses; fall back to the raw text otherwise.
    const message = (() => {
      try {
        const parsed = JSON.parse(body) as { message?: string | string[] };
        return Array.isArray(parsed.message) ? parsed.message.join(" ") : parsed.message;
      } catch {
        return undefined;
      }
    })();
    throw new Error(message ?? `API ${res.status}: ${body}`);
  }
  // A 204, or a 200 with nothing written to the response body (e.g. a
  // controller method that returns void), has no JSON to parse — res.json()
  // throws "Unexpected end of input" on an empty body instead of resolving
  // to nothing.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// A stalled connection (e.g. the backend became unreachable mid-session)
// leaves fetch() neither resolving nor rejecting — bound it so callers
// (and any loading state depending on them) never hang forever.
async function timedFetch(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${API_URL}${path}`, { ...init, cache: "no-store", signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Request to ${path} timed out — check that the backend is reachable.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await timedFetch(path, { headers: await authHeaders() });
  return handle<T>(res);
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await timedFetch(path, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(body),
  });
  return handle<T>(res);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await timedFetch(path, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify(body),
  });
  return handle<T>(res);
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await timedFetch(path, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  return handle<T>(res);
}

// No Content-Type header here on purpose — fetch/RN sets the multipart
// boundary itself from the FormData body, and overriding it with a plain
// "application/json" (as authHeaders() would) breaks the upload silently.
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  const { Authorization } = (await authHeaders()) as Record<string, string>;
  const res = await timedFetch(path, {
    method: "POST",
    headers: Authorization ? { Authorization } : {},
    body: form,
  });
  return handle<T>(res);
}
