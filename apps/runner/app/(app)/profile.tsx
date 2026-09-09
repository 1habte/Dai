import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../context/session";
import { useRunnerProfile } from "../../context/runnerProfile";
import { BottomNav } from "../../components/BottomNav";
import { ConfirmModal } from "../../components/ConfirmModal";
import { LoadingDots } from "../../components/LoadingDots";
import { updateVehicleType, type VehicleType } from "../../lib/runners";
import { friendlyErrorMessage } from "../../lib/errorMessage";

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

const VEHICLES: VehicleType[] = ["motorbike", "bicycle", "on_foot", "car"];

export default function RunnerProfileScreen() {
  const { profile, signOut } = useSession();
  const { runner, refresh } = useRunnerProfile();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(false);
  const [savingVehicle, setSavingVehicle] = useState<VehicleType | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);

  async function chooseVehicle(vehicleType: VehicleType) {
    if (runner?.vehicleType === vehicleType) {
      setEditingVehicle(false);
      return;
    }
    setSavingVehicle(vehicleType);
    setVehicleError(null);
    try {
      await updateVehicleType(vehicleType);
      await refresh();
      setEditingVehicle(false);
    } catch (err) {
      setVehicleError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not update your vehicle"));
    } finally {
      setSavingVehicle(null);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image source={require("../../assets/runnr_mark.png")} style={styles.brandMark} resizeMode="contain" />
          <Text style={styles.eyebrow}>RUNNR PRO</Text>
        </View>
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
          <Pressable style={styles.menuItem} onPress={() => setEditingVehicle(true)}>
            <View style={styles.menuIconWrap}>
              <Ionicons
                name={runner ? VEHICLE_ICONS[runner.vehicleType] : "car-outline"}
                size={18}
                color={COLORS.navy}
              />
            </View>
            <Text style={styles.menuLabel}>Vehicle</Text>
            <Text style={styles.menuValue}>{runner ? VEHICLE_LABELS[runner.vehicleType] : "—"}</Text>
            <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
          </Pressable>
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

      <Modal visible={editingVehicle} transparent animationType="fade" onRequestClose={() => setEditingVehicle(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEditingVehicle(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>What do you ride?</Text>
            <View style={styles.vehicleGrid}>
              {VEHICLES.map((v) => {
                const isCurrent = runner?.vehicleType === v;
                const isSaving = savingVehicle === v;
                return (
                  <Pressable
                    key={v}
                    style={[styles.vehicleCard, isCurrent && styles.vehicleCardActive]}
                    onPress={() => chooseVehicle(v)}
                    disabled={savingVehicle !== null}
                  >
                    {isSaving ? (
                      <LoadingDots colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
                    ) : (
                      <>
                        <Ionicons name={VEHICLE_ICONS[v]} size={26} color={isCurrent ? COLORS.amber : COLORS.slate} />
                        <Text style={[styles.vehicleLabel, isCurrent && styles.vehicleLabelActive]}>
                          {VEHICLE_LABELS[v]}
                        </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}
            </View>
            {vehicleError && <Text style={styles.modalError}>{vehicleError}</Text>}
            <Pressable style={styles.modalCancel} onPress={() => setEditingVehicle(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  brandMark: { width: 16, height: 16 },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(3,27,53,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 22,
  },
  modalTitle: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold, marginBottom: 16 },
  vehicleGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 6 },
  vehicleCard: {
    width: "47%",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingVertical: 18,
  },
  vehicleCardActive: { borderColor: COLORS.amber, backgroundColor: COLORS.amberSoft },
  vehicleLabel: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
  vehicleLabelActive: { color: COLORS.navy, fontFamily: FONT.bold },
  modalError: { color: COLORS.red, fontSize: 12.5, textAlign: "center", marginTop: 10 },
  modalCancel: { alignItems: "center", marginTop: 16 },
  modalCancelText: { color: COLORS.muted, fontSize: 13.5, fontFamily: FONT.semibold },
});
