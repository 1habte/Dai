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
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "../context/session";
import { BootSplash } from "../components/BootSplash";
import { DataLoadingScreen } from "../components/DataLoadingScreen";
import { ConnectionErrorScreen } from "../components/ConnectionErrorScreen";

SplashScreen.preventAutoHideAsync();
Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "");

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

const MIN_BOOT_MS = 2000;

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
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
          <SessionProvider>
            <RootNavigator />
          </SessionProvider>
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
  });

  useEffect(() => {
    const timer = setTimeout(() => setMinBootPassed(true), MIN_BOOT_MS);
    return () => clearTimeout(timer);
  }, []);

  // The approval gate inside (app)/_layout.tsx adds a second nested Stack
  // on top of this one (approved-tabs vs apply/pending) — canGoBack() wasn't
  // reliably reflecting that extra depth, so BottomNav's own "always
  // collapse tab switches through Home" was getting fought by the hardware
  // back key on the tab screens themselves. Handling the three tab-root
  // paths explicitly sidesteps trusting stack depth entirely; anything else
  // (chat, apply, the auth flow) still uses ordinary pop-based back.
  const pathname = usePathname();
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pathname === "/") {
        BackHandler.exitApp();
        return true;
      }
      if (pathname === "/jobs" || pathname === "/profile") {
        router.replace("/");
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
