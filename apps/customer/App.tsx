import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View } from "react-native";

const COLORS = {
  navy: "#1A3755",
  amber: "#F9A11D",
  slate: "#6D7278",
  white: "#FFFFFF",
};

export default function App() {
  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.brandBlock}>
        <Text style={styles.wordmark}>MELIKTEGNA</Text>
        <Text style={styles.amharicWordmark}>መልእክተኛ</Text>
        <Text style={styles.tagline}>የእርስዎ ታማኝ መልእክተኛ</Text>
        <Text style={styles.taglineEn}>Your Trusted Envoy</Text>
      </View>

      <View style={styles.promiseBlock}>
        <Text style={styles.promise}>Request Anything.{"\n"}We&apos;ll Get It.</Text>
      </View>

      <Pressable style={styles.cta} onPress={() => {}}>
        <Text style={styles.ctaText}>Get Started</Text>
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
  brandBlock: {
    alignItems: "center",
    marginBottom: 48,
  },
  wordmark: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: 1,
  },
  amharicWordmark: {
    color: COLORS.amber,
    fontSize: 22,
    fontWeight: "600",
    marginTop: 4,
  },
  tagline: {
    color: COLORS.white,
    fontSize: 14,
    marginTop: 12,
  },
  taglineEn: {
    color: "#B9C4D0",
    fontSize: 12,
    marginTop: 2,
  },
  promiseBlock: {
    marginBottom: 48,
  },
  promise: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 28,
  },
  cta: {
    backgroundColor: COLORS.amber,
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 999,
  },
  ctaText: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: "700",
  },
});
