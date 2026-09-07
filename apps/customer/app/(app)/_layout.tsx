import { Stack } from "expo-router";

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Bottom-nav tab roots switch via router.replace — no slide transition,
          so tapping a tab feels like an instant tab switch instead of a push. */}
      <Stack.Screen name="index" options={{ animation: "none" }} />
      <Stack.Screen name="orders" options={{ animation: "none" }} />
      <Stack.Screen name="wallet" options={{ animation: "none" }} />
      <Stack.Screen name="profile/index" options={{ animation: "none" }} />
    </Stack>
  );
}
