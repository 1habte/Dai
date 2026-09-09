import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View, useWindowDimensions } from "react-native";

// The Dai wordmark + tagline lockup, shown right after the native (icon-only)
// splash hides — one asset, one reveal, unlike the old two-crop RUNNR lockup
// (that one had a separate icon mark stacked above its wordmark; this one
// doesn't, so there's no natural second stage to stagger in).
const ORIGINAL_WIDTH = 950;
const ORIGINAL_HEIGHT = 620;

const REVEAL_DURATION_MS = 380;

export function BootSplash() {
  const { width: screenWidth } = useWindowDimensions();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: REVEAL_DURATION_MS, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
    ]).start();
  }, [opacity, scale]);

  const lockupWidth = screenWidth * 0.72;
  const lockupHeight = (lockupWidth / ORIGINAL_WIDTH) * ORIGINAL_HEIGHT;

  return (
    <View style={styles.container}>
      <Animated.Image
        source={require("../assets/runnr_boot_wordmark.png")}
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
