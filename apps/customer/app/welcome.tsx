import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
import { useEffect, useRef, useState } from "react";
import { Animated, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppFont } from "../lib/useAppFont";
import { useLanguage } from "../context/language";
import { LanguagePickerModal } from "../components/LanguagePickerModal";

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; labelKey: string }[] = [
  { icon: "flash-outline", labelKey: "welcome.featureFastDelivery" },
  { icon: "shield-checkmark-outline", labelKey: "welcome.featureSafeReliable" },
  { icon: "location-outline", labelKey: "welcome.featureAnywhere" },
  { icon: "heart-outline", labelKey: "welcome.featureTrustedEnvoys" },
];

const SKY_HEIGHT = 130;
const SILHOUETTE = "#2B2118";
const SILHOUETTE_LIGHT = "#3A2E20";

// Base city buildings, plus two Addis Ababa landmarks: the Entoto lattice
// broadcast tower and a slender modern high-rise (Bole-area skyscraper).
const BUILDINGS = [
  { x: 0, width: 27, height: 30 },
  { x: 29, width: 27, height: 50 },
  { x: 58, width: 27, height: 20 }, // low, behind the Entoto tower
  { x: 87, width: 27, height: 20 }, // low, behind the Entoto tower
  { x: 145, width: 27, height: 46 },
  { x: 174, width: 27, height: 44 },
  { x: 203, width: 27, height: 42 },
  { x: 232, width: 27, height: 43 },
  { x: 261, width: 27, height: 44 },
  { x: 319, width: 27, height: 52 },
  { x: 348, width: 27, height: 35 },
  { x: 377, width: 23, height: 47 },
];

function AddisSkyline() {
  return (
    <Svg width="100%" height={SKY_HEIGHT} viewBox={`0 0 400 ${SKY_HEIGHT}`}>
      {BUILDINGS.map((b, i) => (
        <Rect
          key={i}
          x={b.x}
          y={SKY_HEIGHT - b.height}
          width={b.width}
          height={b.height}
          fill={i % 2 === 0 ? SILHOUETTE : SILHOUETTE_LIGHT}
        />
      ))}

      {/* Entoto broadcast tower */}
      <Line x1={100} y1={SKY_HEIGHT} x2={110} y2={35} stroke={SILHOUETTE} strokeWidth={2} />
      <Line x1={120} y1={SKY_HEIGHT} x2={110} y2={35} stroke={SILHOUETTE} strokeWidth={2} />
      <Line x1={103} y1={105} x2={117} y2={105} stroke={SILHOUETTE} strokeWidth={1.5} />
      <Line x1={105} y1={85} x2={115} y2={85} stroke={SILHOUETTE} strokeWidth={1.5} />
      <Line x1={107} y1={65} x2={113} y2={65} stroke={SILHOUETTE} strokeWidth={1.5} />
      <Line x1={103} y1={105} x2={115} y2={85} stroke={SILHOUETTE} strokeWidth={1} />
      <Line x1={117} y1={105} x2={105} y2={85} stroke={SILHOUETTE} strokeWidth={1} />
      <Line x1={105} y1={85} x2={113} y2={65} stroke={SILHOUETTE} strokeWidth={1} />
      <Line x1={115} y1={85} x2={107} y2={65} stroke={SILHOUETTE} strokeWidth={1} />
      <Line x1={110} y1={35} x2={110} y2={15} stroke={SILHOUETTE} strokeWidth={1.5} />
      <Circle cx={110} cy={13} r={2.2} fill={COLORS.amber} />

      {/* Slender modern high-rise */}
      <Rect x={288} y={30} width={26} height={SKY_HEIGHT - 30} fill={SILHOUETTE} />
      <Rect x={294} y={10} width={14} height={20} fill={SILHOUETTE} />
    </Svg>
  );
}

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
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

      <Pressable
        style={[styles.languageSwitcher, { top: 16 + insets.top }]}
        onPress={() => setLanguagePickerVisible(true)}
        hitSlop={8}
      >
        <Ionicons name="language" size={15} color={COLORS.navy} />
        {/* Always shows the OTHER language's own name — when that's Amharic,
            the label itself needs the Ethiopic font regardless of which
            language is currently active, unlike the rest of this screen. */}
        <Text
          style={[
            styles.languageSwitcherText,
            language === "en" && { fontFamily: "NotoSansEthiopic_700Bold" },
          ]}
        >
          {language === "en" ? "አማርኛ" : "English"}
        </Text>
      </Pressable>

      <LanguagePickerModal visible={languagePickerVisible} onClose={() => setLanguagePickerVisible(false)} />

      <Animated.View
        style={[styles.content, { opacity: fade, transform: [{ translateY: rise }] }]}
      >
        <Image
          source={require("../assets/dai_logo_transparent.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={[styles.headline, { fontFamily: font("extrabold") }]}>{t("welcome.headline1")}</Text>
        <Text style={[styles.headline, { fontFamily: font("extrabold") }]}>{t("welcome.headline2")}</Text>

        <View style={styles.featureBar}>
          {FEATURES.map((f, i) => (
            <View key={f.labelKey} style={[styles.featureItem, i > 0 && styles.featureDivider]}>
              <Ionicons name={f.icon} size={20} color={COLORS.amber} />
              <Text style={[styles.featureLabel, { fontFamily: font("semibold") }]}>{t(f.labelKey)}</Text>
            </View>
          ))}
        </View>
      </Animated.View>

      <View style={styles.actions}>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/phone")}>
          <Text style={[styles.primaryButtonText, { fontFamily: font("bold") }]}>{t("welcome.getStarted")}</Text>
          <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => router.push("/phone")}>
          <Text style={[styles.secondaryButtonText, { fontFamily: font("bold") }]}>{t("welcome.login")}</Text>
        </Pressable>
      </View>

      <View style={styles.skyline} pointerEvents="none">
        <AddisSkyline />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  languageSwitcher: {
    position: "absolute",
    right: 20,
    zIndex: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.75)",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    ...SHADOW.card,
  },
  languageSwitcherText: { color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.bold },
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
    fontFamily: FONT.extrabold,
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
    fontFamily: FONT.semibold,
    textAlign: "center",
    lineHeight: 13,
  },
  actions: {
    paddingHorizontal: 24,
    paddingBottom: 140,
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
    fontFamily: FONT.bold,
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
    fontFamily: FONT.bold,
  },
  skyline: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: SKY_HEIGHT,
  },
});
