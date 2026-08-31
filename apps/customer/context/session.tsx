import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { apiGet } from "../lib/api";

export interface Profile {
  id: string;
  phone: string;
  fullName: string | null;
  email: string | null;
  address: string | null;
  role: string;
  walletBalanceEtb: number;
}

const SessionContext = createContext<{
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
  // True only once we've exhausted retries trying to load a real profile for
  // a real session — distinct from profile simply being null, which used to
  // also mean "not loaded yet" and "confirmed no profile" at the same time,
  // silently misrouting to complete-profile whenever a fetch merely failed.
  profileLoadFailed: boolean;
  refreshProfile: () => Promise<void>;
  retryProfileLoad: () => Promise<void>;
  signOut: () => Promise<void>;
} | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession must be used within a SessionProvider");
  return value;
}

// getSession() can trigger a network call to refresh an expired token, and
// that call has no built-in timeout — if it hangs, the whole boot sequence
// never proceeds and the boot screen sits there indefinitely. Every other
// network call in this app already goes through timedFetch's 25s bound;
// this gives getSession() the same protection.
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);

  // Throws on failure — callers decide what a failed refresh means for them.
  const refreshProfile = useCallback(async () => {
    const data = await apiGet<Profile>("/auth/me");
    // Prisma serializes Decimal fields as strings over JSON.
    setProfile({ ...data, walletBalanceEtb: Number(data.walletBalanceEtb) });
    setProfileLoadFailed(false);
  }, []);

  // The backend may be a cold, sleeping free-tier instance — the first
  // request's 25s timeout may itself be what finishes waking it up, so a
  // second attempt should land on an already-warm instance and come back
  // fast. Two attempts, not more: each one can take the full 25s, so this
  // is already a ~50s worst case. Used both on initial boot AND on every
  // fresh sign-in — a sign-in that hits a cold backend on its one-and-only
  // attempt used to leave an existing user's real profile stuck unloaded,
  // misrouting them to complete-profile as if they were brand new.
  const refreshProfileWithRetry = useCallback(async () => {
    const attempts = 2;
    for (let i = 0; i < attempts; i++) {
      try {
        await refreshProfile();
        return;
      } catch {
        if (i === attempts - 1) throw new Error("refreshProfileWithRetry exhausted");
      }
    }
  }, [refreshProfile]);

  const retryProfileLoad = useCallback(async () => {
    setProfileLoadFailed(false);
    try {
      await refreshProfileWithRetry();
    } catch {
      setProfileLoadFailed(true);
    }
  }, [refreshProfileWithRetry]);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await withTimeout(supabase.auth.getSession(), 15000);
        setSession(data.session);
        if (data.session) {
          try {
            await refreshProfileWithRetry();
          } catch {
            // A real failure, not "no profile yet" — surfaced explicitly so
            // the UI can offer a retry instead of silently guessing this
            // means the user has never set a name.
            setProfileLoadFailed(true);
          }
        }
      } catch {
        setSession(null);
        setProfile(null);
      } finally {
        setIsLoading(false);
      }
    })();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        try {
          await refreshProfileWithRetry();
        } catch {
          setProfileLoadFailed(true);
        }
      } else {
        setProfile(null);
        setProfileLoadFailed(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [refreshProfileWithRetry]);

  return (
    <SessionContext
      value={{
        session,
        profile,
        isLoading,
        profileLoadFailed,
        refreshProfile,
        retryProfileLoad,
        signOut: async () => {
          await supabase.auth.signOut();
        },
      }}
    >
      {children}
    </SessionContext>
  );
}
