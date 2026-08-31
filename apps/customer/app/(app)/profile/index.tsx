import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Linking } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav } from "../../../components/BottomNav";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { useSession } from "../../../context/session";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

const BUSINESS_APP_URL = process.env.EXPO_PUBLIC_BUSINESS_APP_URL ?? "http://localhost:3002";

function MenuItem({
  icon,
  label,
  onPress,
  isLast,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  isLast?: boolean;
}) {
  return (
    <Pressable style={[styles.menuItem, isLast && styles.menuItemLast]} onPress={onPress}>
      <View style={styles.menuIconWrap}>
        <Ionicons name={icon} size={18} color={COLORS.navy} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, signOut } = useSession();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 20 + insets.top }]}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.fullName?.[0]?.toUpperCase() ?? "?"}</Text>
        </View>
        <Text style={styles.name}>{profile?.fullName ?? "—"}</Text>
        <Text style={styles.phone}>{profile?.phone}</Text>

        <View style={styles.menu}>
          <MenuItem
            icon="location-outline"
            label="Address"
            onPress={() => router.push("/profile/address")}
          />
          <MenuItem
            icon="notifications-outline"
            label="Notifications"
            onPress={() => router.push("/profile/notifications")}
          />
          <MenuItem
            icon="settings-outline"
            label="Account Settings"
            onPress={() => router.push("/profile/account-settings")}
          />
          <MenuItem
            icon="storefront-outline"
            label="Register your business"
            onPress={() => Linking.openURL(BUSINESS_APP_URL)}
          />
          <MenuItem
            icon="help-buoy-outline"
            label="Support"
            onPress={() => router.push("/profile/support")}
            isLast
          />
        </View>

        <Pressable style={styles.signOutButton} onPress={() => setConfirmingSignOut(true)}>
          <Ionicons name="log-out-outline" size={18} color="#DC2626" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>

      <BottomNav active="profile" />

      <ConfirmModal
        visible={confirmingSignOut}
        icon="log-out-outline"
        title="Sign out"
        message="Are you sure you want to sign out?"
        confirmLabel="Sign Out"
        danger
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
        onCancel={() => setConfirmingSignOut(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 18, fontWeight: "800" },
  body: { flex: 1, alignItems: "center", paddingTop: 32, paddingHorizontal: 20 },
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
  phone: { color: COLORS.slate, fontSize: 13, marginTop: 2, marginBottom: 24 },
  menu: {
    width: "100%",
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 24,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  menuItemLast: { borderBottomWidth: 0 },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { flex: 1, color: COLORS.navy, fontSize: 14, fontWeight: "600" },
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
