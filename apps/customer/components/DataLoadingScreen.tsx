import { Image, StyleSheet, View } from "react-native";
import { LoadingDots } from "./LoadingDots";

// Shown after the brand splash finishes but the session/profile fetch is
// still in flight (a cold backend instance can take up to ~50s) — same cream
// background as the splash so the two read as one continuous moment, with
// the brand mark carried over so it doesn't go blank in between.
export function DataLoadingScreen() {
  return (
    <View style={styles.container}>
      <Image source={require("../assets/dai_mark_red.png")} style={styles.mark} resizeMode="contain" />
      <LoadingDots />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FDF8F0",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  mark: { width: 111, height: 48 },
});
