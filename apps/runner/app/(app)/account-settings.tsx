import { COLORS, FONT } from "../../lib/theme";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useAppFont } from "../../lib/useAppFont";

export default function AccountSettingsScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("accountSettings.title")}</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.body}>
        <Pressable style={styles.row} onPress={() => router.push("/change-name" as never)}>
          <Ionicons name="person-outline" size={18} color={COLORS.navy} />
          <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>{t("accountSettings.changeName")}</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => router.push("/change-phone" as never)}>
          <Ionicons name="call-outline" size={18} color={COLORS.navy} />
          <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>{t("accountSettings.changePhone")}</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => router.push("/bank-details" as never)}>
          <Ionicons name="card-outline" size={18} color={COLORS.navy} />
          <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>{t("accountSettings.bankDetails")}</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold },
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
});
