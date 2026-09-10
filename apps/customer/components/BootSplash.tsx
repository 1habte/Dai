import { Image, StyleSheet, View, useWindowDimensions } from "react-native";

// The Dai wordmark + tagline lockup, shown right after the native splash
// hides. The native splash (app.config.js's expo-splash-screen plugin) now
// paints this exact same wordmark at effectively the same size, so this is
// a static continuation, not a reveal — no fade/scale animation, since any
// motion here would show up as a visible "pop" the instant JS takes over
// from the native splash instead of a seamless handoff.
const ORIGINAL_WIDTH = 950;
const ORIGINAL_HEIGHT = 620;

export function BootSplash() {
  const { width: screenWidth } = useWindowDimensions();
  const lockupWidth = screenWidth * 0.72;
  const lockupHeight = (lockupWidth / ORIGINAL_WIDTH) * ORIGINAL_HEIGHT;

  return (
    <View style={styles.container}>
      <Image
        source={require("../assets/dai_boot_wordmark.png")}
        style={{ width: lockupWidth, height: lockupHeight }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FDF8F0",
    alignItems: "center",
    justifyContent: "center",
  },
});
