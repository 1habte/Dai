import { COLORS } from "../lib/theme";
import { Image, StyleSheet, View } from "react-native";
import { LoadingDots } from "./LoadingDots";

// The one loading screen shown for every gap after the boot splash — session
// bootstrap, profile fetch, runner-profile fetch — so there's a single
// consistent "the app is starting up" moment instead of a plain generic
// loader flashing in before this one takes over.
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
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  mark: { width: 111, height: 48 },
});
