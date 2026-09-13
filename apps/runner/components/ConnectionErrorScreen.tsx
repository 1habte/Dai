import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { LoadingDots } from "./LoadingDots";
import { useAppFont } from "../lib/useAppFont";

// Shown when we have a real, signed-in session but couldn't confirm the
// profile behind it after retrying — deliberately never falls through to
// complete-profile in this state, since that would be guessing "no name"
// when the honest answer is "we don't know yet."
export function ConnectionErrorScreen({ onRetry }: { onRetry: () => Promise<void> }) {
  const { t } = useTranslation();
  const font = useAppFont();
  const [retrying, setRetrying] = useState(false);

  async function retry() {
    setRetrying(true);
    await onRetry();
    setRetrying(false);
  }

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name="cloud-offline-outline" size={32} color={COLORS.amber} />
      </View>
      <Text style={[styles.title, { fontFamily: font("extrabold") }]}>{t("connectionError.title")}</Text>
      <Text style={[styles.subtitle, { fontFamily: font("regular") }]}>{t("connectionError.subtitle")}</Text>
      <Pressable style={styles.button} onPress={retry} disabled={retrying}>
        {retrying ? (
          <LoadingDots colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
        ) : (
          <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("common.retry")}</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "rgba(242,43,29,0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: { color: COLORS.white, fontSize: 20, fontFamily: FONT.extrabold, marginBottom: 8 },
  subtitle: {
    color: "#B9C4D0",
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 28,
  },
  button: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 40,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 160,
  },
  buttonText: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.bold },
});
