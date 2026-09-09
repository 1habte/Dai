import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from "react";
import { getMyRunnerProfile, type RunnerProfile } from "../lib/runners";

const RunnerProfileContext = createContext<{
  // null distinctly means "never applied" — not "still loading".
  runner: RunnerProfile | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
} | null>(null);

export function useRunnerProfile() {
  const value = use(RunnerProfileContext);
  if (!value) throw new Error("useRunnerProfile must be used within a RunnerProfileProvider");
  return value;
}

// Fetched once here (rather than separately by Home/Jobs/Profile) so every
// screen agrees on application status without re-implementing the same
// loading/error dance, and so accepting a job or going online in one screen
// is instantly visible from another.
export function RunnerProfileProvider({ children }: PropsWithChildren) {
  const [runner, setRunner] = useState<RunnerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setRunner(await getMyRunnerProfile());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your account");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return <RunnerProfileContext value={{ runner, isLoading, error, refresh }}>{children}</RunnerProfileContext>;
}
