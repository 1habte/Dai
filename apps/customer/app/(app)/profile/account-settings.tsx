import { Pressable, StyleSheet, Text, View } from "react-native";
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

export default function AccountSettingsScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/profile"))} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={styles.headerTitle}>Account Settings</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.body}>
        <Pressable style={styles.row} onPress={() => router.push("/profile/change-phone")}>
          <Ionicons name="call-outline" size={18} color={COLORS.navy} />
          <Text style={styles.rowLabel}>Change phone number</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => router.push("/profile/delete-account")}>
          <Ionicons name="trash-outline" size={18} color="#DC2626" />
          <Text style={[styles.rowLabel, styles.dangerLabel]}>Delete account</Text>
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
    paddingVertical: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 16, fontWeight: "700" },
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
  rowLabel: { flex: 1, color: COLORS.navy, fontSize: 14, fontWeight: "600" },
  dangerLabel: { color: "#DC2626" },
});
