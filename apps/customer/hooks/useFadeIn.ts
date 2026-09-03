import { useEffect, useRef } from "react";
import { Animated } from "react-native";

// Staggered fade-in + slide-up for a screen's sections on mount — originally
// Home-only, now shared so every screen gets the same "smooth" arrival
// instead of just popping into view.
export function useFadeIn(delay: number) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(value, {
      toValue: 1,
      duration: 450,
      delay,
      useNativeDriver: true,
    }).start();
  }, [value, delay]);
  return {
    opacity: value,
    transform: [
      {
        translateY: value.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }),
      },
    ],
  };
}
