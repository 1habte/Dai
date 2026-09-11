import { Image, StyleSheet, Text, View } from "react-native";

// Cream background + the same red "Dai" wordmark the customer app uses —
// matching that app's splash exactly, "Pro" set alongside as plain text
// rather than needing its own flattened red "Dai Pro" asset (none exists).
// The native splash (app.config.js) paints the same cream + red "Dai" the
// instant the app launches, before JS even loads; "Pro" appearing a beat
// later here is a much smaller handoff gap than the old red-bg/white-text
// scheme flipping entirely.
export function BootSplash() {
  return (
    <View style={styles.container}>
      <View style={styles.lockup}>
        <Image source={require("../assets/dai_logo_transparent.png")} style={styles.mark} resizeMode="contain" />
        <Text style={styles.pro}>Pro</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FDF8F0",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  lockup: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  mark: { width: 190, height: 106 },
  pro: { color: "#F2551F", fontSize: 32, fontWeight: "800", marginBottom: 14 },
});
