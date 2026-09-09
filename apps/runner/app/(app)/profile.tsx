import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../context/session";
import { useRunnerProfile } from "../../context/runnerProfile";
import { BottomNav } from "../../components/BottomNav";
import { ConfirmModal } from "../../components/ConfirmModal";
import type { VehicleType } from "../../lib/runners";

const VEHICLE_LABELS: Record<VehicleType, string> = {
  motorbike: "Motorbike",
  bicycle: "Bicycle",
  on_foot: "On Foot",
  car: "Car",
};

const VEHICLE_ICONS: Record<VehicleType, keyof typeof Ionicons.glyphMap> = {
  motorbike: "car-sport-outline",
  bicycle: "bicycle-outline",
  on_foot: "walk-outline",
  car: "car-outline",
};

export default function RunnerProfileScreen() {
  const { profile, signOut } = useSession();
  const { runner } = useRunnerProfile();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>RUNNR PRO</Text>
        <Text style={styles.title}>Profile</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.fullName?.[0]?.toUpperCase() ?? "?"}</Text>
        </View>
        <Text style={styles.name}>{profile?.fullName ?? "—"}</Text>
        <Text style={styles.phone}>{profile?.phone}</Text>

        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{runner?.rating.toFixed(1) ?? "—"}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{runner ? Number(runner.floatBalanceEtb).toLocaleString() : "—"} ETB</Text>
            <Text style={styles.statLabel}>Float Balance</Text>
          </View>
        </View>

        <View style={styles.menu}>
          <View style={styles.menuItem}>
            <View style={styles.menuIconWrap}>
              <Ionicons
                name={runner ? VEHICLE_ICONS[runner.vehicleType] : "car-outline"}
                size={18}
                color={COLORS.navy}
              />
            </View>
            <Text style={styles.menuLabel}>Vehicle</Text>
            <Text style={styles.menuValue}>{runner ? VEHICLE_LABELS[runner.vehicleType] : "—"}</Text>
          </View>
        </View>

        <Pressable style={styles.signOutButton} onPress={() => setConfirmingSignOut(true)}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.red} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </View>

      <BottomNav active="profile" />

      <ConfirmModal
        visible={confirmingSignOut}
        icon="log-out-outline"
        title="Sign out?"
        message="You'll need to verify your phone number again to sign back in."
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
  header: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20 },
  eyebrow: { color: COLORS.slate, fontSize: 11, fontFamily: FONT.bold, letterSpacing: 1 },
  title: { color: COLORS.navy, fontSize: 24, fontFamily: FONT.extrabold, marginTop: 4 },
  body: { flex: 1, paddingHorizontal: 20, alignItems: "center" },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { color: COLORS.white, fontSize: 28, fontFamily: FONT.extrabold },
  name: { color: COLORS.navy, fontSize: 18, fontFamily: FONT.bold },
  phone: { color: COLORS.slate, fontSize: 13, marginTop: 2, marginBottom: 20 },
  statRow: { flexDirection: "row", gap: 12, width: "100%", marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    alignItems: "center",
    ...SHADOW.card,
  },
  statValue: { color: COLORS.navy, fontSize: 18, fontFamily: FONT.extrabold },
  statLabel: { color: COLORS.slate, fontSize: 11, fontFamily: FONT.semibold, marginTop: 4 },
  menu: {
    width: "100%",
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    marginBottom: 24,
    ...SHADOW.card,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { flex: 1, color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.semibold },
  menuValue: { color: COLORS.slate, fontSize: 13 },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  signOutText: { color: COLORS.red, fontSize: 14, fontFamily: FONT.bold },
});
