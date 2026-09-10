import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";

// "Pro" writes itself in next to the wordmark a moment after it appears —
// same staged reveal as before, minus the tagline underneath.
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
      <View style={styles.row}>
        <Image source={require("../assets/dai_wordmark_white.png")} style={styles.mark} resizeMode="contain" />
        <Animated.Text
          style={[styles.pro, { opacity: wordmarkOpacity, transform: [{ translateY: wordmarkTranslateY }] }]}
        >
          Pro
        </Animated.Text>
      </View>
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
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  mark: { width: 220, height: 122 },
  pro: { color: "#FFFFFF", fontSize: 34, fontWeight: "800", marginBottom: 2 },
});
