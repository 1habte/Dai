import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import Mapbox from "@rnmapbox/maps";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "../context/session";
import { BootSplash } from "../components/BootSplash";
import { ConnectionErrorScreen } from "../components/ConnectionErrorScreen";

Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "");

// The native splash can only safely show the mark (see splash.png / app.json)
// — Android's splash rendering silently crops anything wider, regardless of
// resizeMode. Hide it as soon as JS mounts and hand off to <BootSplash>,
// which shows the full branding with no such constraint.
SplashScreen.preventAutoHideAsync();

// BootSplash's REVEAL_DELAY_MS (1000) + REVEAL_DURATION_MS (550) + a further
// 2s holding the full reveal before navigating on — mark alone, then wordmark
// + tagline write in, then both together, then home (when the backend
// responds quickly; a slow one just extends this floor, it never cuts short).
const MIN_BOOT_MS = 1000 + 550 + 2000;

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <View style={styles.webBackdrop}>
      <View style={styles.webPhoneFrame}>
        {/* Every screen here has a light background — "dark" keeps status
            bar icons/text visible instead of the default light-on-light,
            which used to leave only the battery/signal numbers legible. */}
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

// This is a native mobile app — on web (used only for quick UI iteration,
// not a real target platform) constrain it to a phone-sized column instead
// of stretching full-bleed across a desktop browser window.
const styles = StyleSheet.create({
  webBackdrop:
    Platform.OS === "web" ? { flex: 1, backgroundColor: "#1C2126", alignItems: "center" } : { flex: 1 },
  webPhoneFrame: Platform.OS === "web" ? { flex: 1, width: "100%", maxWidth: 430 } : { flex: 1 },
});

function RootNavigator() {
  const { session, profile, isLoading, profileLoadFailed, retryProfileLoad } = useSession();
  const [minBootPassed, setMinBootPassed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinBootPassed(true), MIN_BOOT_MS);
    return () => clearTimeout(timer);
  }, []);

  const ready = !isLoading && minBootPassed;

  if (!ready) return <BootSplash />;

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
