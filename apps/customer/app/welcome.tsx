import { useEffect, useRef } from "react";
import { Animated, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

const COLORS = {
  navy: "#1A3755",
  amber: "#F9A11D",
  slate: "#6D7278",
  white: "#FFFFFF",
};

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: "flash-outline", label: "Fast\nDelivery" },
  { icon: "shield-checkmark-outline", label: "Safe &\nReliable" },
  { icon: "location-outline", label: "Anywhere\nin Your City" },
  { icon: "heart-outline", label: "Trusted\nEnvoys" },
];

const BUILDING_HEIGHTS = [40, 68, 50, 88, 60, 78, 100, 76, 58, 90, 46, 82, 62, 40];
const TOWER_INDEX = 6;

export default function WelcomeScreen() {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 650, useNativeDriver: true }),
    ]).start();
  }, [fade, rise]);

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#FDF8F0", "#FBEBD8", "#F4D9B8"]} style={StyleSheet.absoluteFill} />

      <Animated.View
        style={[styles.content, { opacity: fade, transform: [{ translateY: rise }] }]}
      >
        <Image
          source={require("../assets/runnr_logo_transparent.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.headline}>Request Anything.</Text>
        <Text style={styles.headline}>We&apos;ll Get It.</Text>

        <View style={styles.featureBar}>
          {FEATURES.map((f, i) => (
            <View key={f.label} style={[styles.featureItem, i > 0 && styles.featureDivider]}>
              <Ionicons name={f.icon} size={20} color={COLORS.amber} />
              <Text style={styles.featureLabel}>{f.label}</Text>
            </View>
          ))}
        </View>
      </Animated.View>

      <View style={styles.actions}>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/phone")}>
          <Text style={styles.primaryButtonText}>Get Started</Text>
          <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => router.push("/phone")}>
          <Text style={styles.secondaryButtonText}>Login</Text>
        </Pressable>
      </View>

      <View style={styles.skyline} pointerEvents="none">
        {BUILDING_HEIGHTS.map((h, i) => (
          <View key={i} style={styles.buildingSlot}>
            {i === TOWER_INDEX && <View style={styles.towerTip} />}
            <View
              style={[
                styles.building,
                { height: h, backgroundColor: i % 2 === 0 ? "#2B2118" : "#3A2E20" },
              ]}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  logo: {
    width: "78%",
    height: 220,
    marginBottom: 8,
  },
  headline: {
    color: COLORS.navy,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30,
  },
  featureBar: {
    flexDirection: "row",
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    paddingVertical: 16,
    marginTop: 28,
    width: "100%",
  },
  featureItem: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  featureDivider: {
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255,255,255,0.14)",
  },
  featureLabel: {
    color: COLORS.white,
    fontSize: 10.5,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 13,
  },
  actions: {
    paddingHorizontal: 24,
    paddingBottom: 120,
    gap: 10,
  },
  primaryButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: COLORS.amber,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: "700",
  },
  skyline: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 110,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  buildingSlot: {
    flex: 1,
    alignItems: "center",
  },
  building: {
    width: "100%",
    marginHorizontal: 1,
  },
  towerTip: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2B2118",
    marginBottom: -3,
  },
});
