import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { useAppFont } from "../../../lib/useAppFont";

export default function AccountSettingsScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  return (
    <View style={styles.container}>
      <ScreenHeader title={t("accountSettings.title")} />

      <View style={styles.body}>
        <Pressable style={styles.row} onPress={() => router.push("/profile/change-name" as never)}>
          <Ionicons name="person-outline" size={18} color={COLORS.navy} />
          <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>{t("accountSettings.changeName")}</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => router.push("/profile/change-phone")}>
          <Ionicons name="call-outline" size={18} color={COLORS.navy} />
          <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>{t("accountSettings.changePhone")}</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => router.push("/profile/delete-account")}>
          <Ionicons name="trash-outline" size={18} color="#DC2626" />
          <Text style={[styles.rowLabel, styles.dangerLabel, { fontFamily: font("semibold") }]}>
            {t("accountSettings.deleteAccount")}
          </Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  rowLabel: { flex: 1, color: COLORS.navy, fontSize: 14, fontFamily: FONT.semibold },
  dangerLabel: { color: "#DC2626" },
});
