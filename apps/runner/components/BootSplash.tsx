import { Image, StyleSheet, View } from "react-native";

// A single flattened "Dai Pro" image, not a wordmark + animated "Pro" text —
// the native splash (app.config.js) paints this exact same image the
// instant the app launches, before JS even loads; animating "Pro" in
// separately here just reintroduced a visible two-stage "first it's Dai,
// then Pro pops in" moment on top of what should read as one continuous,
// already-fully-formed splash.
export function BootSplash() {
  return (
    <View style={styles.container}>
      <Image source={require("../assets/dai_wordmark_pro_white.png")} style={styles.mark} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F22B1D",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  mark: { width: 298, height: 122 },
});
