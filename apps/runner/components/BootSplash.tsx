import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";

// The Dai mark already reads as a full wordmark on its own (unlike the old
// icon-only "R" mark), so it holds alone first, then "Pro" + the tagline
// write themselves in next to/under it — same staged reveal as before, just
// without a separately-rendered "Dai" text since the image already is one.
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
        <Image source={require("../assets/runnr_mark_on_dark.png")} style={styles.mark} resizeMode="contain" />
        <Animated.Text
          style={[styles.pro, { opacity: wordmarkOpacity, transform: [{ translateY: wordmarkTranslateY }] }]}
        >
          Pro
        </Animated.Text>
      </View>
      <Animated.Text style={[styles.tagline, { opacity: wordmarkOpacity }]}>ENVOY APP</Animated.Text>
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
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  mark: { width: 210, height: 99 },
  pro: { color: "#FE5601", fontSize: 34, fontWeight: "800", marginBottom: 2 },
  tagline: {
    color: "#7C93AE",
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 3,
    marginTop: 10,
  },
});
