import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BottomNav } from "../../components/BottomNav";
import { useSession } from "../../context/session";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

export default function ProfileScreen() {
  const { profile, signOut } = useSession();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.fullName?.[0]?.toUpperCase() ?? "?"}</Text>
        </View>
        <Text style={styles.name}>{profile?.fullName ?? "—"}</Text>
        <Text style={styles.phone}>{profile?.phone}</Text>

        <Pressable style={styles.signOutButton} onPress={signOut}>
          <Ionicons name="log-out-outline" size={18} color="#DC2626" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>

      <BottomNav active="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 18, fontWeight: "800" },
  body: { flex: 1, alignItems: "center", paddingTop: 40, paddingHorizontal: 20 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  avatarText: { color: COLORS.amber, fontSize: 28, fontWeight: "800" },
  name: { color: COLORS.navy, fontSize: 17, fontWeight: "700" },
  phone: { color: COLORS.slate, fontSize: 13, marginTop: 2, marginBottom: 32 },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1.5,
    borderColor: "#F3D3D3",
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  signOutText: { color: "#DC2626", fontSize: 13, fontWeight: "700" },
});
