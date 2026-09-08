import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

const NAVY = "#031B35";
const AMBER = "#FE5601";

interface LoadingDotsProps {
  colors?: string[];
  size?: number;
}

export function LoadingDots({ colors = [NAVY, AMBER, NAVY], size = 16 }: LoadingDotsProps) {
  const values = useRef(colors.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const animations = values.map((value, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(value, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration: 380,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay((colors.length - 1 - i) * 140),
        ]),
      ),
    );
    Animated.parallel(animations).start();
    return () => animations.forEach((a) => a.stop());
  }, [values, colors.length]);

  return (
    <View style={styles.row}>
      {values.map((value, i) => (
        <Animated.View
          key={i}
          style={[
            styles.dot,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: colors[i % colors.length],
              opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
              transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // minHeight matches a typical button/text line's height so swapping a
  // label for dots doesn't shrink the container and read as "off-center" —
  // justifyContent/alignItems then genuinely center the dots inside that.
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 20 },
  dot: {},
});
