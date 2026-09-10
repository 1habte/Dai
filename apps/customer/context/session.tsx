import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from "react";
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
  photoUrl: string | null;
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
  // True while a profile fetch triggered by a fresh sign-in is in flight —
  // distinct from the initial-boot `isLoading`, which is already false by
  // the time an existing session signs in again. Without this, a returning
  // user (one who already has a name saved) briefly sees complete-profile
  // flash before Home, since `profile` reads as null for the instant
  // between the session appearing and the profile actually arriving.
  isFetchingProfile: boolean;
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
  const [isFetchingProfile, setIsFetchingProfile] = useState(false);

  // Throws on failure — callers decide what a failed refresh means for them.
  const refreshProfile = useCallback(async () => {
    const data = await apiGet<Profile>("/auth/me");
    // Prisma serializes Decimal fields as strings over JSON.
    setProfile({ ...data, walletBalanceEtb: Number(data.walletBalanceEtb) });
    setProfileLoadFailed(false);
  }, []);

  // Supabase's onAuthStateChange fires an "INITIAL_SESSION" event the
  // instant it's subscribed to, IN ADDITION to the manual getSession() call
  // in the bootstrap effect below — both used to independently call
  // refreshProfileWithRetry at the same time on every boot, hammering a
  // cold backend with two concurrent 2-attempt retry cycles that could
  // interleave and stomp on each other's result. A single in-flight promise
  // means every caller shares the same attempt instead of racing.
  const inFlightRef = useRef<Promise<void> | null>(null);

  // The backend may be a cold, sleeping free-tier instance — cold starts
  // have been observed taking well over a minute in practice, longer than
  // the original 2-attempt/50s budget accounted for. Three attempts at 25s
  // gives ~75s of real patience before concluding this is a genuine failure
  // rather than "still waking up" — and because every caller shares the one
  // in-flight attempt (see above), this budget is spent once per boot/sign-in,
  // not once per caller.
  const refreshProfileWithRetry = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current;

    setIsFetchingProfile(true);
    const attempt = (async () => {
      const attempts = 3;
      for (let i = 0; i < attempts; i++) {
        try {
          await refreshProfile();
          return;
        } catch {
          if (i === attempts - 1) throw new Error("refreshProfileWithRetry exhausted");
        }
      }
    })();

    inFlightRef.current = attempt;
    try {
      await attempt;
    } finally {
      inFlightRef.current = null;
      setIsFetchingProfile(false);
    }
  }, [refreshProfile]);

  // Used to be setProfileLoadFailed(false) *before* awaiting the retry —
  // that cleared the "couldn't connect" screen immediately on tapping Try
  // Again, and since profile was still null at that instant, the router
  // guard below had nothing to go on but "session exists, no profile" for
  // the whole ~75s retry window, which is exactly the guard that means
  // "show complete-profile." Users saw their own name-entry screen flash up
  // on every retry, even though the fetch quietly succeeded moments later.
  // Now profileLoadFailed only changes once the retry actually resolves, so
  // ConnectionErrorScreen (with its own spinner) stays up the whole time.
  const retryProfileLoad = useCallback(async () => {
    try {
      await refreshProfileWithRetry();
      setProfileLoadFailed(false);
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
        isFetchingProfile,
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
