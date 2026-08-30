import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "../context/session";
import { BootSplash } from "../components/BootSplash";

// The native splash can only safely show the mark (see splash.png / app.json)
// — Android's splash rendering silently crops anything wider, regardless of
// resizeMode. Hide it as soon as JS mounts and hand off to <BootSplash>,
// which shows the full branding with no such constraint.
SplashScreen.preventAutoHideAsync();

const MIN_BOOT_MS = 1500;

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { session, profile, isLoading } = useSession();
  const [minBootPassed, setMinBootPassed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinBootPassed(true), MIN_BOOT_MS);
    return () => clearTimeout(timer);
  }, []);

  const ready = !isLoading && minBootPassed;

  if (!ready) return <BootSplash />;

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
