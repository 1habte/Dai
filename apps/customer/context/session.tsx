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
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
} | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession must be used within a SessionProvider");
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Throws on failure — callers decide what a failed refresh means for them.
  // A silent "treat any failure as no profile" here previously misrouted
  // users to complete-profile whenever the request merely timed out (e.g.
  // a cold Render instance taking longer than the request timeout to wake
  // up), even for accounts that already had a saved name.
  const refreshProfile = useCallback(async () => {
    const data = await apiGet<Profile>("/auth/me");
    // Prisma serializes Decimal fields as strings over JSON.
    setProfile({ ...data, walletBalanceEtb: Number(data.walletBalanceEtb) });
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

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        setSession(data.session);
        if (data.session) {
          try {
            await refreshProfileWithRetry();
          } catch {
            setProfile(null);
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
        // A failure here shouldn't wipe out an already-loaded, valid
        // profile from an earlier successful fetch — but if there's no
        // profile loaded yet (a fresh sign-in), retrying is exactly what
        // prevents a cold backend from stranding the user on
        // complete-profile despite already having a saved name.
        try {
          await refreshProfileWithRetry();
        } catch {
          // ignore — see comment above
        }
      } else {
        setProfile(null);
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
        refreshProfile,
        signOut: async () => {
          await supabase.auth.signOut();
        },
      }}
    >
      {children}
    </SessionContext>
  );
}
