import { Image, StyleSheet, View } from "react-native";

// The Dai wordmark, shown right after the native splash hides. The native
// splash (app.config.js's expo-splash-screen plugin) paints this exact same
// image at imageWidth 280 — this used a stale 950x620 box that didn't match
// the actual asset (1097x610), so "contain" was letterboxing it smaller than
// the native splash's version, plus a screen-width-relative size that could
// itself drift from the native splash's fixed 280dp on some devices. Both
// together read as a visible resize the instant JS took over. Matching the
// real asset ratio and using the same fixed width as the native config
// makes this a static continuation instead of a second, slightly different
// splash.
const ASSET_WIDTH = 1097;
const ASSET_HEIGHT = 610;
const LOCKUP_WIDTH = 280;
const LOCKUP_HEIGHT = (LOCKUP_WIDTH / ASSET_WIDTH) * ASSET_HEIGHT;

export function BootSplash() {
  return (
    <View style={styles.container}>
      <Image
        source={require("../assets/dai_boot_wordmark.png")}
        style={{ width: LOCKUP_WIDTH, height: LOCKUP_HEIGHT }}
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
