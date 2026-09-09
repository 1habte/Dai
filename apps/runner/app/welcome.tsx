import { COLORS, FONT } from "../lib/theme";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: "cash-outline", label: "Earn on\nYour Schedule" },
  { icon: "navigate-outline", label: "Jobs Near\nYou" },
  { icon: "shield-checkmark-outline", label: "Paid\nSecurely" },
];

export default function WelcomeScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Image source={require("../assets/runnr_mark_on_dark.png")} style={styles.mark} resizeMode="contain" />
        <Text style={styles.wordmark}>RUNNR Pro</Text>
        <Text style={styles.tagline}>Deliver errands around Addis Ababa and get paid for it.</Text>

        <View style={styles.featureBar}>
          {FEATURES.map((f, i) => (
            <View key={f.label} style={[styles.featureItem, i > 0 && styles.featureDivider]}>
              <Ionicons name={f.icon} size={20} color={COLORS.amber} />
              <Text style={styles.featureLabel}>{f.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/phone")}>
          <Text style={styles.primaryButtonText}>Get Started</Text>
          <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => router.push("/phone")}>
          <Text style={styles.secondaryButtonText}>Login</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.navy },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  mark: { width: 84, height: 84, marginBottom: 18 },
  wordmark: { color: COLORS.white, fontSize: 24, fontFamily: FONT.extrabold, marginBottom: 10 },
  tagline: {
    color: "#B9C4D0",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 28,
  },
  featureBar: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 18,
    paddingVertical: 16,
    width: "100%",
  },
  featureItem: { flex: 1, alignItems: "center", gap: 6, paddingHorizontal: 4 },
  featureDivider: { borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.14)" },
  featureLabel: {
    color: COLORS.white,
    fontSize: 10.5,
    fontFamily: FONT.semibold,
    textAlign: "center",
    lineHeight: 13,
  },
  actions: { paddingHorizontal: 28, paddingBottom: 60, gap: 10 },
  primaryButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: { color: COLORS.white, fontSize: 16, fontFamily: FONT.bold },
  secondaryButton: {
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.3)",
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
  },
  secondaryButtonText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
});
