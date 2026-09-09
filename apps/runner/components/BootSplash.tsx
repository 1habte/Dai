import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";

// Same two-stage reveal as the customer app's BootSplash (see
// apps/customer/components/BootSplash.tsx): the mark holds alone for a
// moment, then the wordmark fades and rises in underneath it.
const REVEAL_DELAY_MS = 400;
const REVEAL_DURATION_MS = 450;

export function BootSplash() {
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkTranslateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(wordmarkOpacity, {
        toValue: 1,
        duration: REVEAL_DURATION_MS,
        delay: REVEAL_DELAY_MS,
        useNativeDriver: true,
      }),
      Animated.timing(wordmarkTranslateY, {
        toValue: 0,
        duration: REVEAL_DURATION_MS,
        delay: REVEAL_DELAY_MS,
        useNativeDriver: true,
      }),
    ]).start();
  }, [wordmarkOpacity, wordmarkTranslateY]);

  return (
    <View style={styles.container}>
      <View style={styles.glowAmber} pointerEvents="none" />
      <View style={styles.glowLight} pointerEvents="none" />

      <Image source={require("../assets/runnr_mark_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Animated.View
        style={{ opacity: wordmarkOpacity, transform: [{ translateY: wordmarkTranslateY }], alignItems: "center" }}
      >
        <Text style={styles.wordmark}>
          RUNNR <Text style={styles.pro}>Pro</Text>
        </Text>
        <Text style={styles.tagline}>ENVOY APP</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#031B35",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  glowAmber: {
    position: "absolute",
    top: "28%",
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "#FE5601",
    opacity: 0.16,
  },
  glowLight: {
    position: "absolute",
    top: "34%",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "#FFFFFF",
    opacity: 0.05,
  },
  mark: { width: 108, height: 108, marginBottom: 22 },
  wordmark: { color: "#FFFFFF", fontSize: 30, fontWeight: "800", letterSpacing: 0.5 },
  pro: { color: "#FE5601" },
  tagline: {
    color: "#7C93AE",
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 3,
    marginTop: 8,
  },
});
