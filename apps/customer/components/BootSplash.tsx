import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View, useWindowDimensions } from "react-native";

// Shown right after the native (mark-only) splash hides. The full lockup
// artwork (mark + wordmark + tagline) is split into two crops so the mark
// can appear first and never move, while the wordmark + tagline fade in
// underneath it — instead of the whole lockup popping in as one image.
const ORIGINAL_WIDTH = 942;
const MARK_HEIGHT = 362;
const WORDMARK_HEIGHT = 215;

export function BootSplash() {
  const { width: screenWidth } = useWindowDimensions();
  const wordmarkOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(wordmarkOpacity, {
      toValue: 1,
      duration: 380,
      delay: 450,
      useNativeDriver: true,
    }).start();
  }, [wordmarkOpacity]);

  const lockupWidth = screenWidth * 0.72;
  const scale = lockupWidth / ORIGINAL_WIDTH;

  return (
    <View style={styles.container}>
      <View style={{ width: lockupWidth }}>
        <Image
          source={require("../assets/runnr_boot_mark.png")}
          style={{ width: lockupWidth, height: MARK_HEIGHT * scale }}
          resizeMode="contain"
        />
        <Animated.Image
          source={require("../assets/runnr_boot_wordmark.png")}
          style={{
            width: lockupWidth,
            height: WORDMARK_HEIGHT * scale,
            opacity: wordmarkOpacity,
          }}
          resizeMode="contain"
        />
      </View>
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
