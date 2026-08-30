import { Image, StyleSheet, View } from "react-native";

// Shown right after the native (mark-only) splash hides. The native splash
// has to survive an Android size constraint we can't fully control, so it
// only carries the mark; the full lockup (mark + wordmark + tagline) is
// rendered here instead, as plain React Native content with no OS-imposed
// crop risk.
export function BootSplash() {
  return (
    <View style={styles.container}>
      <Image
        source={require("../assets/runnr_logo_transparent.png")}
        style={styles.logo}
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
  logo: {
    width: "60%",
    height: 220,
  },
});
