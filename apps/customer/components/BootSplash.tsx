import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View, useWindowDimensions } from "react-native";

// The Dai wordmark + tagline lockup, shown right after the native (icon-only)
// splash hides — one asset, one reveal, unlike the old two-crop RUNNR lockup
// (that one had a separate icon mark stacked above its wordmark; this one
// doesn't, so there's no natural second stage to stagger in).
const ORIGINAL_WIDTH = 950;
const ORIGINAL_HEIGHT = 620;

export function BootSplash() {
  const { width: screenWidth } = useWindowDimensions();
  // Opacity starts at 1, not 0 — this used to fade in over ~380ms, which on
  // top of the native splash already showing read as the logo taking a
  // beat to actually appear. It should be there the instant this mounts.
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 8, tension: 90, useNativeDriver: true }).start();
  }, [scale]);

  const lockupWidth = screenWidth * 0.72;
  const lockupHeight = (lockupWidth / ORIGINAL_WIDTH) * ORIGINAL_HEIGHT;

  return (
    <View style={styles.container}>
      <Animated.Image
        source={require("../assets/dai_boot_wordmark.png")}
        style={{ width: lockupWidth, height: lockupHeight, opacity, transform: [{ scale }] }}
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
