import { COLORS, FONT } from "../lib/theme";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppFont } from "../lib/useAppFont";
import { useLanguage } from "../context/language";
import { LanguagePickerModal } from "../components/LanguagePickerModal";

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; labelKey: string }[] = [
  { icon: "cash-outline", labelKey: "welcome.featureEarn" },
  { icon: "navigate-outline", labelKey: "welcome.featureJobs" },
  { icon: "shield-checkmark-outline", labelKey: "welcome.featurePaid" },
];

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);

  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.languageSwitcher, { top: 16 + insets.top }]}
        onPress={() => setLanguagePickerVisible(true)}
        hitSlop={8}
      >
        <Ionicons name="language" size={15} color={COLORS.navy} />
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

      <View style={styles.content}>
        <View style={styles.lockup}>
          <Image source={require("../assets/dai_logo_transparent.png")} style={styles.mark} resizeMode="contain" />
          <Text style={styles.wordmark}>Pro</Text>
        </View>
        <Text style={[styles.tagline, { fontFamily: font("regular") }]}>{t("welcome.tagline")}</Text>

        <View style={styles.featureBar}>
          {FEATURES.map((f, i) => (
            <View key={f.labelKey} style={[styles.featureItem, i > 0 && styles.featureDivider]}>
              <Ionicons name={f.icon} size={20} color={COLORS.amber} />
              <Text style={[styles.featureLabel, { fontFamily: font("semibold") }]}>{t(f.labelKey)}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable style={styles.primaryButton} onPress={() => router.push("/phone")}>
          <Text style={[styles.primaryButtonText, { fontFamily: font("bold") }]}>{t("welcome.getStarted")}</Text>
          <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => router.push("/phone")}>
          <Text style={[styles.secondaryButtonText, { fontFamily: font("bold") }]}>{t("welcome.login")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.cream },
  languageSwitcher: {
    position: "absolute",
    right: 20,
    zIndex: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.white,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  languageSwitcherText: { color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.bold },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
  lockup: { flexDirection: "row", alignItems: "flex-end", gap: 6, marginBottom: 10 },
  mark: { width: 168, height: 94 },
  wordmark: { color: COLORS.amber, fontSize: 24, fontFamily: FONT.extrabold, marginBottom: 12 },
  tagline: {
    color: COLORS.slate,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 28,
  },
  featureBar: {
    flexDirection: "row",
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    paddingVertical: 16,
    width: "100%",
  },
  featureItem: { flex: 1, alignItems: "center", gap: 6, paddingHorizontal: 4 },
  featureDivider: { borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.14)" },
  featureLabel: {
    color: COLORS.white,
    fontSize: 10.5,
    fontFamily: FONT.semibold,
    textAlign: "center",
    lineHeight: 13,
  },
  actions: { paddingHorizontal: 28, paddingBottom: 60, gap: 10 },
  primaryButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: { color: COLORS.white, fontSize: 16, fontFamily: FONT.bold },
  secondaryButton: {
    borderWidth: 1.5,
    borderColor: COLORS.navy,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
  },
  secondaryButtonText: { color: COLORS.navy, fontSize: 15, fontFamily: FONT.bold },
});
