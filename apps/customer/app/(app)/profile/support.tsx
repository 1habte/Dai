import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

const CHANNELS: {
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  label: string;
  value: string;
  url: string;
}[] = [
  {
    icon: "paper-plane",
    tint: "#229ED9",
    label: "Telegram",
    value: "@QTechTeam",
    url: "https://t.me/QTechTeam",
  },
  {
    icon: "logo-instagram",
    tint: "#E1306C",
    label: "Instagram",
    value: "@dangllorac",
    url: "https://instagram.com/dangllorac",
  },
  {
    icon: "call",
    tint: COLORS.amber,
    label: "Phone",
    value: "0943 845 982",
    url: "tel:+251943845982",
  },
  {
    icon: "mail",
    tint: COLORS.navy,
    label: "Email",
    value: "support@qcuts.app",
    url: "mailto:support@qcuts.app?subject=Runnr Support",
  },
];

export default function SupportScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/profile"))} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={styles.headerTitle}>Support</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.body}>
        <View style={styles.hero}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="help-buoy" size={26} color={COLORS.amber} />
          </View>
          <Text style={styles.heroTitle}>We're here to help</Text>
          <Text style={styles.heroSubtitle}>Reach us through any of these channels.</Text>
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
                <Text style={styles.rowLabel}>{c.label}</Text>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 16, fontWeight: "700" },
  body: { padding: 20 },
  hero: { alignItems: "center", marginBottom: 28, marginTop: 12 },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "rgba(254,86,1,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  heroTitle: { color: COLORS.navy, fontSize: 18, fontWeight: "800", marginBottom: 4 },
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
  rowLabel: { color: COLORS.navy, fontSize: 14, fontWeight: "700" },
  rowValue: { color: COLORS.slate, fontSize: 12.5, marginTop: 2 },
});
