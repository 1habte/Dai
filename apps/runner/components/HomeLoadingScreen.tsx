import { COLORS } from "../lib/theme";
import { Image, StyleSheet, View } from "react-native";
import { LoadingDots } from "./LoadingDots";

// The one loading state that sits directly between the boot splash and Home
// itself (the runner-profile fetch that decides approved vs. apply) — shown
// with the brand mark so it reads as "Home is starting up", not as a
// separate generic screen wedged in between the splash and the real app.
export function HomeLoadingScreen() {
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
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  mark: { width: 74, height: 32 },
});
