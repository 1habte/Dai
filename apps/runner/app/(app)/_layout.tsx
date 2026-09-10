import { Stack } from "expo-router";
import { RunnerProfileProvider, useRunnerProfile } from "../../context/runnerProfile";
import { HomeLoadingScreen } from "../../components/HomeLoadingScreen";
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

  if (isLoading) return <HomeLoadingScreen />;
  if (error) return <ConnectionErrorScreen onRetry={refresh} />;

  const approved = runner?.applicationStatus === "approved";

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={approved}>
        <Stack.Screen name="index" />
        <Stack.Screen name="jobs" />
        <Stack.Screen name="profile" />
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
