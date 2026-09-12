import { useEffect, useState } from "react";
import { BackHandler, Platform, StyleSheet, View } from "react-native";
import { Stack, router, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import Mapbox from "@rnmapbox/maps";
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
import { registerForPushNotifications } from "../lib/pushNotifications";
import { BootSplash } from "../components/BootSplash";
import { DataLoadingScreen } from "../components/DataLoadingScreen";
import { ConnectionErrorScreen } from "../components/ConnectionErrorScreen";

SplashScreen.preventAutoHideAsync();

// Unlike the customer app, a runner is expected to have this app open and
// waiting — a new job alert needs its sound even in the foreground, not
// just when backgrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

if (Platform.OS === "android") {
  Notifications.setNotificationChannelAsync("default", {
    name: "default",
    importance: Notifications.AndroidImportance.MAX,
  });
}

// Kept at a full 2s per explicit direction — "faster" meant cold-start
// latency before anything paints, not how long the splash itself stays up
// once it does.
const MIN_BOOT_MS = 2000;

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
        {/* Every screen here has a light background (Home/Jobs/Profile all
            sit on COLORS.bg) — "light" (white) icon/text style made the
            system clock, battery, and signal icons render white-on-white,
            i.e. invisible, which read as "the status bar disappeared." */}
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

// Same web-preview constraint as the customer app — not a real target
// platform, just a convenient way to iterate on UI quickly.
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

  // Asks for push permission the moment someone's signed in, on the very
  // first launch — a runner going offline-app is exactly the case where a
  // "new job nearby" push matters most, so this shouldn't wait on them
  // finding a settings screen. Safe to call on every boot: the OS dialog
  // only appears once per install either way.
  useEffect(() => {
    if (session) {
      registerForPushNotifications().catch(() => {
        // Best-effort — a failed registration (offline, backend hiccup)
        // shouldn't surface anywhere; it'll just retry on the next boot.
      });
    }
  }, [session]);

  // Home is the true root now — Jobs and Profile are ordinary pushed screens
  // (reached via the hamburger/menu items, each with its own back button),
  // so hardware back on them just pops like any other pushed screen. Only
  // Home itself, with nothing left to pop, exits the app.
  const pathname = usePathname();
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pathname === "/") {
        BackHandler.exitApp();
        return true;
      }
      if (router.canGoBack()) return false;
      BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, [pathname]);

  const brandRevealDone = minBootPassed && fontsLoaded;

  if (!brandRevealDone) return <BootSplash />;
  if (isLoading) return <DataLoadingScreen />;

  // A returning user (one who already has a name saved) signing in fresh —
  // `profile` is still null for the brief moment between the session
  // appearing and the profile actually loading. Without this, that gap read
  // as "no profile yet," briefly flashing complete-profile before Home.
  if (session && !profile && isFetchingProfile) return <DataLoadingScreen />;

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
