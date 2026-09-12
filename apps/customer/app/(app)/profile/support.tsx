import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { useAppFont } from "../../../lib/useAppFont";

const CHANNELS: {
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  labelKey: string | null;
  label: string;
  value: string;
  url: string;
}[] = [
  {
    icon: "paper-plane",
    tint: "#229ED9",
    labelKey: null,
    label: "Telegram",
    value: "@QTechTeam",
    url: "https://t.me/QTechTeam",
  },
  {
    icon: "logo-instagram",
    tint: "#E1306C",
    labelKey: null,
    label: "Instagram",
    value: "@dangllorac",
    url: "https://instagram.com/dangllorac",
  },
  {
    icon: "call",
    tint: COLORS.amber,
    labelKey: "support.phone",
    label: "Phone",
    value: "0943 845 982",
    url: "tel:+251943845982",
  },
  {
    icon: "mail",
    tint: COLORS.navy,
    labelKey: "support.email",
    label: "Email",
    value: "support@qcuts.app",
    url: "mailto:support@qcuts.app?subject=Dai Support",
  },
];

export default function SupportScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  return (
    <View style={styles.container}>
      <ScreenHeader title={t("support.title")} />

      <View style={styles.body}>
        <View style={styles.hero}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="help-buoy" size={26} color={COLORS.amber} />
          </View>
          <Text style={[styles.heroTitle, { fontFamily: font("extrabold") }]}>{t("support.heroTitle")}</Text>
          <Text style={[styles.heroSubtitle, { fontFamily: font("regular") }]}>{t("support.subtitle")}</Text>
        </View>

        <View style={styles.list}>
          {CHANNELS.map((c, i) => (
            <Pressable
              key={c.label}
              style={[styles.row, i === CHANNELS.length - 1 && styles.rowLast]}
              onPress={() => Linking.openURL(c.url)}
            >
              <View style={[styles.iconWrap, { backgroundColor: `${c.tint}1A` }]}>
                <Ionicons name={c.icon} size={20} color={c.tint} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>
                  {c.labelKey ? t(c.labelKey) : c.label}
                </Text>
                <Text style={styles.rowValue}>{c.value}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 20 },
  hero: { alignItems: "center", marginBottom: 28, marginTop: 12 },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "rgba(242,43,29,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  heroTitle: { color: COLORS.navy, fontSize: 18, fontFamily: FONT.extrabold, marginBottom: 4 },
  heroSubtitle: { color: COLORS.slate, fontSize: 13, textAlign: "center" },
  list: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowLast: { borderBottomWidth: 0 },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1 },
  rowLabel: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.bold },
  rowValue: { color: COLORS.slate, fontSize: 12.5, marginTop: 2 },
});
