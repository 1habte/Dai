import { useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Platform, StyleSheet, View, type AppStateStatus } from "react-native";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import Mapbox from "@rnmapbox/maps";
import { registerForPushNotifications } from "../lib/pushNotifications";
import { resumeGuard } from "../lib/appResumeGuard";
import {
  useFonts,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import {
  NotoSansEthiopic_500Medium,
  NotoSansEthiopic_600SemiBold,
  NotoSansEthiopic_700Bold,
  NotoSansEthiopic_800ExtraBold,
} from "@expo-google-fonts/noto-sans-ethiopic";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "../context/session";
import { LanguageProvider } from "../context/language";
import { BootSplash } from "../components/BootSplash";
import { HomeSkeleton } from "../components/HomeSkeleton";
import { ConnectionErrorScreen } from "../components/ConnectionErrorScreen";

// The native splash can only safely show the mark (see splash.png / app.json)
// — Android's splash rendering silently crops anything wider, regardless of
// resizeMode. Hide it as soon as JS mounts and hand off to <BootSplash>,
// which shows the full branding with no such constraint.
SplashScreen.preventAutoHideAsync();

// Foreground behavior for a notification arriving while the app is already
// open — without this, expo-notifications' default is to show nothing.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

if (Platform.OS === "android") {
  Notifications.setNotificationChannelAsync("default", {
    name: "default",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

// This is a FLOOR, not a delay before loading starts — SessionProvider's own
// session/profile fetch begins the instant it mounts, in parallel with this
// timer and the BootSplash animation, since both live as siblings under
// RootLayout rather than one waiting on the other. `ready` below only holds
// the splash up until whichever finishes last: if the backend responds fast,
// this timer is what's actually being waited on (mark alone, wordmark +
// tagline write in, brief hold); if the backend is slow, this floor is a
// no-op and BootSplash just stays up until the real fetch resolves. Kept at
// a full 2s per explicit direction — "faster" meant cold-start latency
// before anything paints, not how long the splash itself stays up once it
// does.
const MIN_BOOT_MS = 2000;
const RESET_TO_HOME_AFTER_MS = 5 * 60 * 1000;

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
    // Moved out of module scope — a synchronous native bridge call there ran
    // before the first render, blocking BootSplash from painting that beat
    // sooner. Nothing needs the Mapbox token set before the map screens
    // that actually use it mount.
    Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "");
  }, []);

  return (
    <View style={styles.webBackdrop}>
      <View style={styles.webPhoneFrame}>
        {/* Every screen here has a light background — "dark" keeps status
            bar icons/text visible instead of the default light-on-light,
            which used to leave only the battery/signal numbers legible. */}
        <StatusBar style="dark" />
        <SafeAreaProvider>
          <LanguageProvider>
            <SessionProvider>
              <RootNavigator />
            </SessionProvider>
          </LanguageProvider>
        </SafeAreaProvider>
      </View>
    </View>
  );
}

// This is a native mobile app — on web (used only for quick UI iteration,
// not a real target platform) constrain it to a phone-sized column instead
// of stretching full-bleed across a desktop browser window.
const styles = StyleSheet.create({
  webBackdrop:
    Platform.OS === "web" ? { flex: 1, backgroundColor: "#1C2126", alignItems: "center" } : { flex: 1 },
  webPhoneFrame: Platform.OS === "web" ? { flex: 1, width: "100%", maxWidth: 430 } : { flex: 1 },
});

function RootNavigator() {
  const { session, profile, isLoading, profileLoadFailed, isFetchingProfile, retryProfileLoad } = useSession();
  const [minBootPassed, setMinBootPassed] = useState(false);
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    NotoSansEthiopic_500Medium,
    NotoSansEthiopic_600SemiBold,
    NotoSansEthiopic_700Bold,
    NotoSansEthiopic_800ExtraBold,
  });

  useEffect(() => {
    const timer = setTimeout(() => setMinBootPassed(true), MIN_BOOT_MS);
    return () => clearTimeout(timer);
  }, []);

  // Asks for permission the moment someone's actually signed in, on the
  // very first launch — not buried behind a trip to the Notifications
  // settings screen. Safe to call unconditionally on every boot: the OS
  // permission dialog only appears once per install (undetermined ->
  // asks; already granted -> just re-syncs the token silently; already
  // denied -> no-ops without re-prompting), matching how a one-time ask
  // is supposed to behave everywhere else.
  useEffect(() => {
    if (session) {
      registerForPushNotifications().catch(() => {
        // Best-effort — a failed registration (offline, backend hiccup)
        // shouldn't surface anywhere; it'll just retry on the next boot.
      });
    }
  }, [session]);

  // Tapping a push notification should land directly on the thing it's
  // about (the order's tracking screen, or the chat it's a message from) —
  // not just open the app to whatever screen it was last on. The backend
  // attaches this `data` payload to every push it sends (see
  // NotificationsService.sendToUser call sites).
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { type?: string; errandId?: string }
        | undefined;
      if (!data?.errandId) return;
      if (data.type === "chat") {
        router.push({ pathname: "/errand/[id]/chat" as never, params: { id: data.errandId } });
      } else if (data.type === "tracking") {
        router.push({ pathname: "/errand/[id]", params: { id: data.errandId } });
      }
    });
    return () => sub.remove();
  }, []);

  // Real back-stack semantics everywhere (BottomNav now pushes tabs instead
  // of replacing) means the only thing left to handle explicitly is the true
  // root: once there's nothing left to pop, exit instead of silently
  // swallowing the press (Android's default behavior here isn't reliable
  // once any navigator sits between the press and the OS).
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (router.canGoBack()) return false;
      BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, []);

  // Reopening from the background lands back on Home — but only if it's
  // been away long enough to count as a fresh session. A quick app-switch
  // (checking a text, glancing at another app) should resume exactly where
  // it was; only a real gap away resets to Home, same idea as the OS's own
  // "resume vs. relaunch" distinction.
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const backgroundedAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (!session || !profile?.fullName) return;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (appStateRef.current === "active" && nextState.match(/inactive|background/)) {
        backgroundedAtRef.current = Date.now();
      } else if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === "active" &&
        !resumeGuard.suppressed
      ) {
        const awayMs = backgroundedAtRef.current ? Date.now() - backgroundedAtRef.current : Infinity;
        if (awayMs >= RESET_TO_HOME_AFTER_MS) router.replace("/");
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, [session, profile?.fullName]);

  // The brand splash plays for a fixed, unchanging duration (minBootPassed +
  // fonts) regardless of how the data fetch is going; once that's done, a
  // still-loading data fetch goes straight into Home's own shimmering
  // skeleton instead of a separate plain spinner screen first — that used to
  // read as three stacked loading stages (splash, spinner, skeleton) for
  // what's really one continuous wait.
  const brandRevealDone = minBootPassed && fontsLoaded;

  if (!brandRevealDone) return <BootSplash />;
  if (isLoading) return <HomeSkeleton />;

  // A returning user (one who already has a name saved) signing in fresh —
  // `profile` is still null for the brief moment between the session
  // appearing and the profile actually loading. Without this, that gap read
  // as "no profile yet," briefly flashing complete-profile before Home.
  if (session && !profile && isFetchingProfile) return <HomeSkeleton />;

  // A real, signed-in session whose profile we couldn't confirm after
  // retrying — never guess this means "no name saved yet" (that used to
  // misroute existing users to complete-profile). Offer a manual retry
  // instead of silently picking a wrong answer.
  if (session && !profile && profileLoadFailed) {
    return <ConnectionErrorScreen onRetry={retryProfileLoad} />;
  }

  const hasCompleteProfile = !!profile?.fullName;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session && hasCompleteProfile}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session && !hasCompleteProfile}>
        <Stack.Screen name="complete-profile" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="phone" />
        <Stack.Screen name="verify" />
      </Stack.Protected>
    </Stack>
  );
}
