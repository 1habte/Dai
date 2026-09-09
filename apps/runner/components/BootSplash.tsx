import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";

// Same two-stage reveal as the customer app's BootSplash (see
// apps/customer/components/BootSplash.tsx): the mark holds alone for a
// moment, then the wordmark fades and rises in underneath it — instead of
// the whole lockup just popping into view at once.
const REVEAL_DELAY_MS = 300;
const REVEAL_DURATION_MS = 300;

export function BootSplash() {
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;
  const wordmarkTranslateY = useRef(new Animated.Value(8)).current;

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
      <Image source={require("../assets/runnr_mark_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Animated.Text
        style={[styles.wordmark, { opacity: wordmarkOpacity, transform: [{ translateY: wordmarkTranslateY }] }]}
      >
        RUNNR <Text style={styles.pro}>Pro</Text>
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#031B35",
    alignItems: "center",
    justifyContent: "center",
  },
  mark: { width: 96, height: 96, marginBottom: 18 },
  wordmark: { color: "#FFFFFF", fontSize: 26, fontWeight: "800", letterSpacing: 0.5 },
  pro: { color: "#FE5601" },
});
