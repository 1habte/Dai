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

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiGet<Profile>("/auth/me");
      // Prisma serializes Decimal fields as strings over JSON.
      setProfile({ ...data, walletBalanceEtb: Number(data.walletBalanceEtb) });
    } catch {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        setSession(data.session);
        if (data.session) await refreshProfile();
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
        await refreshProfile();
      } else {
        setProfile(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [refreshProfile]);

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
