import { Image, StyleSheet, Text, View } from "react-native";

// Simpler than the customer app's BootSplash (no separate mark/wordmark crop
// assets for this app yet) — just the mark and a plain "Runner" wordmark
// over the brand navy while the session/profile fetch is in flight.
export function BootSplash() {
  return (
    <View style={styles.container}>
      <Image source={require("../assets/runnr_mark_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Text style={styles.wordmark}>RUNNR</Text>
      <Text style={styles.subtitle}>RUNNER</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#031B35",
    alignItems: "center",
    justifyContent: "center",
  },
  mark: { width: 96, height: 96, marginBottom: 16 },
  wordmark: { color: "#FFFFFF", fontSize: 24, fontWeight: "800", letterSpacing: 1 },
  subtitle: { color: "#FE5601", fontSize: 13, fontWeight: "700", letterSpacing: 3, marginTop: 4 },
});
