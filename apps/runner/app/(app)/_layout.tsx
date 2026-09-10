import { Stack } from "expo-router";
import { RunnerProfileProvider, useRunnerProfile } from "../../context/runnerProfile";
import { DataLoadingScreen } from "../../components/DataLoadingScreen";
import { ConnectionErrorScreen } from "../../components/ConnectionErrorScreen";

export default function AppLayout() {
  return (
    <RunnerProfileProvider>
      <Gate />
    </RunnerProfileProvider>
  );
}

function Gate() {
  const { runner, isLoading, error, refresh } = useRunnerProfile();

  if (isLoading) return <DataLoadingScreen />;
  if (error) return <ConnectionErrorScreen onRetry={refresh} />;

  const approved = runner?.applicationStatus === "approved";

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={approved}>
        {/* The bottom nav's three tabs are stack screens, not a real tab
            navigator — the default push/pop slide read as a jarring page
            transition for what's meant to feel like flat tab-switching.
            Pushed detail screens (chat, settings) keep the normal slide. */}
        <Stack.Screen name="index" options={{ animation: "none" }} />
        <Stack.Screen name="jobs" options={{ animation: "none" }} />
        <Stack.Screen name="profile" options={{ animation: "none" }} />
        <Stack.Screen name="chat" />
        <Stack.Screen name="account-settings" />
        <Stack.Screen name="change-name" />
        <Stack.Screen name="change-phone" />
      </Stack.Protected>
      <Stack.Protected guard={!approved}>
        <Stack.Screen name="apply" />
      </Stack.Protected>
    </Stack>
  );
}
