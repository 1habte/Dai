import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useState } from "react";

const COLORS = {
  navy: "#1A3755",
  amber: "#F9A11D",
  slate: "#6D7278",
  white: "#FFFFFF",
};

export default function App() {
  const [isOnline, setIsOnline] = useState(false);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.wordmark}>MELIKTEGNA</Text>
        <Text style={styles.subtitle}>Runner</Text>
      </View>

      <View style={styles.statusCard}>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>{isOnline ? "You're Online" : "You're Offline"}</Text>
          <Switch
            value={isOnline}
            onValueChange={setIsOnline}
            trackColor={{ true: COLORS.amber, false: "#3A5170" }}
            thumbColor={COLORS.white}
          />
        </View>
        <Text style={styles.statusHint}>
          {isOnline ? "Waiting for nearby errands…" : "Go online to receive dispatch requests"}
        </Text>
      </View>

      <Pressable style={styles.secondaryButton} onPress={() => {}}>
        <Text style={styles.secondaryButtonText}>View Float Balance</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  wordmark: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 1,
  },
  subtitle: {
    color: COLORS.amber,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 4,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  statusCard: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusLabel: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "600",
  },
  statusHint: {
    color: "#B9C4D0",
    fontSize: 13,
    marginTop: 10,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: COLORS.amber,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 999,
  },
  secondaryButtonText: {
    color: COLORS.amber,
    fontSize: 14,
    fontWeight: "600",
  },
});
