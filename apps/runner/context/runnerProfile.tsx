import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { AppState, type AppStateStatus } from "react-native";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
import { router } from "expo-router";
import { getMyRunnerProfile, updateMyLocation, type RunnerProfile } from "../lib/runners";

const RunnerProfileContext = createContext<{
  // null distinctly means "never applied" — not "still loading".
  runner: RunnerProfile | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  // The runner's own live GPS position — kept here (not per-screen) so
  // Home's always-on map and Jobs' active-job map read the same fix
  // instead of each running their own watcher.
  myLocation: { lat: number; lng: number } | null;
  locationPermissionDenied: boolean;
} | null>(null);

export function useRunnerProfile() {
  const value = use(RunnerProfileContext);
  if (!value) throw new Error("useRunnerProfile must be used within a RunnerProfileProvider");
  return value;
}

const RESUME_AS_FRESH_AFTER_MS = 5 * 60 * 1000;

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

  // A quick app-switch (checking a text, glancing at another app) shouldn't
  // force a re-fetch — the profile/job polls already keep things fresh
  // within a few seconds. Coming back after a real gap away is treated like
  // a fresh boot instead of waiting for the next poll tick.
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const backgroundedAtRef = useRef<number | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (appStateRef.current === "active" && nextState.match(/inactive|background/)) {
        backgroundedAtRef.current = Date.now();
      } else if (appStateRef.current.match(/inactive|background/) && nextState === "active") {
        const awayMs = backgroundedAtRef.current ? Date.now() - backgroundedAtRef.current : Infinity;
        if (awayMs >= RESUME_AS_FRESH_AFTER_MS) refresh();
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [refresh]);

  const approved = runner?.applicationStatus === "approved";

  // The map is always showing a pin for the runner's own position (Home)
  // regardless of online status — the GPS watch runs whenever the app is
  // usable at all, independent of whether we're also pushing it to the
  // backend for customers to see.
  const [myLocation, setMyLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationPermissionDenied, setLocationPermissionDenied] = useState(false);

  useEffect(() => {
    if (!approved) return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (status !== "granted") {
        setLocationPermissionDenied(true);
        return;
      }
      setLocationPermissionDenied(false);
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 8000, distanceInterval: 20 },
        (position) => {
          if (cancelled) return;
          setMyLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        },
      );
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [approved]);

  // Only actually reported to the backend (for customers/dispatch to see)
  // while online — the local fix above still drives Home's own map either
  // way, but there's no reason to publish a job-seeking-nobody runner's
  // position anywhere else.
  useEffect(() => {
    if (!myLocation || !runner?.isOnline) return;
    updateMyLocation(myLocation.lat, myLocation.lng).catch(() => {
      // A missed tick just gets picked up by the next position update.
    });
  }, [myLocation, runner?.isOnline]);

  // Tapping a push notification should land directly on the thing it's
  // about — the conversation it's a message from, or the Jobs list for a
  // new-job alert — not just open the app to whatever screen it was last
  // on. The backend attaches this `data` payload to every push it sends
  // (see NotificationsService.sendToUser call sites). A real push (rather
  // than a locally-scheduled one) is what delivers this even while the app
  // is fully backgrounded or killed, so there's no separate app-alive-only
  // notification path to keep in sync with this.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { type?: string; errandId?: string }
        | undefined;
      if (data?.type === "chat" && data.errandId) {
        router.push({ pathname: "/chat" as never, params: { id: data.errandId } });
      } else if (data?.type === "new_job") {
        router.push("/jobs" as never);
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <RunnerProfileContext value={{ runner, isLoading, error, refresh, myLocation, locationPermissionDenied }}>
      {children}
    </RunnerProfileContext>
  );
}
