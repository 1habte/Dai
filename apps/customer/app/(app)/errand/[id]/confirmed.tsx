import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
};

const SPARKLE_POSITIONS = [
  { top: -6, left: -18 },
  { top: -14, right: -10 },
  { bottom: 2, left: -26 },
  { bottom: -12, right: -20 },
];

export default function ErrandConfirmedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 350, useNativeDriver: true }),
    ]).start();
  }, [scale, opacity]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.iconWrap, { transform: [{ scale }], opacity }]}>
        {SPARKLE_POSITIONS.map((pos, i) => (
          <Ionicons key={i} name="sparkles" size={14} color={COLORS.amber} style={[styles.sparkle, pos]} />
        ))}
        <View style={styles.circle}>
          <Ionicons name="checkmark" size={40} color={COLORS.white} />
        </View>
      </Animated.View>

      <Text style={styles.title}>Request Confirmed!</Text>
      <Text style={styles.subtitle}>We&apos;re on it.</Text>

      <View style={styles.messageBox}>
        <Ionicons name="cube-outline" size={22} color={COLORS.navy} />
        <Text style={styles.messageText}>
          We&apos;re finding you a trusted envoy to get your item and deliver it soon.
        </Text>
      </View>

      <Pressable
        style={styles.button}
        onPress={() => router.replace({ pathname: "/errand/[id]", params: { id } })}
      >
        <Ionicons name="location-outline" size={18} color={COLORS.white} />
        <Text style={styles.buttonText}>Track Order</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 32 },
  iconWrap: { marginBottom: 24 },
  sparkle: { position: "absolute" },
  circle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: COLORS.navy, fontSize: 24, fontWeight: "800", marginBottom: 6 },
  subtitle: { color: COLORS.slate, fontSize: 15, marginBottom: 28 },
  messageBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 18,
    marginBottom: 32,
    width: "100%",
  },
  messageText: { flex: 1, color: COLORS.navy, fontSize: 13, lineHeight: 19 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 16,
    width: "100%",
  },
  buttonText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },
});
