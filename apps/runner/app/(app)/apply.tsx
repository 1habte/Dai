import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useEffect, useRef, useState } from "react";
import { Animated, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../context/session";
import { useRunnerProfile } from "../../context/runnerProfile";
import { applyAsRunner, type VehicleType } from "../../lib/runners";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";

const VEHICLES: { key: VehicleType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "motorbike", label: "Motorbike", icon: "car-sport-outline" },
  { key: "bicycle", label: "Bicycle", icon: "bicycle-outline" },
  { key: "on_foot", label: "On Foot", icon: "walk-outline" },
  { key: "car", label: "Car", icon: "car-outline" },
];

// Shown for both "never applied" and "rejected" — a rejected profile is
// just re-submitted with the same apply call (see RunnersService.apply,
// which upserts and resets the status back to pending).
export default function ApplyScreen() {
  const { profile, signOut } = useSession();
  const { runner, refresh } = useRunnerProfile();
  const rejected = runner?.applicationStatus === "rejected";

  if (runner?.applicationStatus === "pending") {
    return <PendingScreen onSignOut={signOut} onRefresh={refresh} />;
  }

  return <VehicleForm rejected={rejected} name={profile?.fullName} onApplied={refresh} onSignOut={signOut} />;
}

function VehicleForm({
  rejected,
  name,
  onApplied,
  onSignOut,
}: {
  rejected: boolean;
  name?: string | null;
  onApplied: () => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [vehicle, setVehicle] = useState<VehicleType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!vehicle) return;
    setError(null);
    setSubmitting(true);
    try {
      await applyAsRunner(vehicle);
      await onApplied();
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not submit your application"));
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      {/* This screen's background is light (COLORS.bg), unlike the other
          auth screens — the red mark, not the white one, so it's actually
          visible here. */}
      <Image source={require("../../assets/dai_mark_red.png")} style={styles.mark} resizeMode="contain" />
      <Text style={styles.greeting}>{name ? `Hi, ${name.split(" ")[0]}` : "Welcome"}</Text>
      <Text style={styles.title}>{rejected ? "Reapply as a Runner" : "Become a Runner"}</Text>

      {rejected && (
        <View style={styles.rejectedBanner}>
          <Ionicons name="close-circle-outline" size={18} color={COLORS.red} />
          <Text style={styles.rejectedBannerText}>
            Your last application wasn't approved. You can apply again below.
          </Text>
        </View>
      )}

      <Text style={styles.sectionLabel}>What do you ride?</Text>
      <View style={styles.vehicleGrid}>
        {VEHICLES.map((v) => {
          const active = vehicle === v.key;
          return (
            <Pressable
              key={v.key}
              style={[styles.vehicleCard, active && styles.vehicleCardActive]}
              onPress={() => setVehicle(v.key)}
            >
              <Ionicons name={v.icon} size={26} color={active ? COLORS.amber : COLORS.slate} />
              <Text style={[styles.vehicleLabel, active && styles.vehicleLabelActive]}>{v.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <Pressable
        style={[styles.primaryButton, (!vehicle || submitting) && styles.primaryButtonDisabled]}
        onPress={submit}
        disabled={!vehicle || submitting}
      >
        {submitting ? (
          <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
        ) : (
          <Text style={styles.primaryButtonText}>Submit Application</Text>
        )}
      </Pressable>

      <Pressable style={styles.signOutLink} onPress={onSignOut}>
        <Text style={styles.signOutLinkText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

function PendingScreen({
  onSignOut,
  onRefresh,
}: {
  onSignOut: () => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const refreshSpin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!refreshing) return;
    refreshSpin.setValue(0);
    const loop = Animated.loop(Animated.timing(refreshSpin, { toValue: 1, duration: 700, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [refreshing, refreshSpin]);
  const refreshSpinDeg = refreshSpin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={styles.centered}>
      <View style={styles.pendingIconWrap}>
        <Ionicons name="time-outline" size={32} color={COLORS.amber} />
      </View>
      <Text style={styles.pendingTitle}>Application Pending</Text>
      <Text style={styles.pendingSubtitle}>
        We're reviewing your runner application. This usually doesn't take long — check back soon.
      </Text>
      <Pressable style={styles.refreshButton} onPress={handleRefresh} disabled={refreshing}>
        <Animated.View style={refreshing ? { transform: [{ rotate: refreshSpinDeg }] } : undefined}>
          <Ionicons name="sync" size={16} color={COLORS.amber} />
        </Animated.View>
        <Text style={styles.refreshButtonText}>{refreshing ? "Checking..." : "Check again"}</Text>
      </Pressable>
      <Pressable style={styles.signOutLink} onPress={onSignOut}>
        <Text style={styles.signOutLinkText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 24, paddingTop: 70 },
  centered: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  mark: { width: 56, height: 56, marginBottom: 20 },
  greeting: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
  title: { color: COLORS.navy, fontSize: 24, fontFamily: FONT.extrabold, marginTop: 2, marginBottom: 24 },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center", marginBottom: 14 },
  rejectedBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "rgba(220,38,38,0.08)",
    borderRadius: RADIUS.md,
    padding: 12,
    marginBottom: 20,
  },
  rejectedBannerText: { flex: 1, color: COLORS.red, fontSize: 12.5, fontFamily: FONT.semibold },
  sectionLabel: {
    color: COLORS.slate,
    fontSize: 11,
    fontFamily: FONT.bold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  vehicleGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 24 },
  vehicleCard: {
    width: "47%",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingVertical: 22,
    ...SHADOW.card,
  },
  vehicleCardActive: { borderColor: COLORS.amber, backgroundColor: COLORS.amberSoft },
  vehicleLabel: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
  vehicleLabelActive: { color: COLORS.navy, fontFamily: FONT.bold },
  primaryButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    alignItems: "center",
  },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { color: COLORS.white, fontSize: 14.5, fontFamily: FONT.bold },
  signOutLink: { alignItems: "center", marginTop: 24 },
  signOutLinkText: { color: COLORS.muted, fontSize: 13, fontFamily: FONT.semibold },
  pendingIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  pendingTitle: { color: COLORS.navy, fontSize: 19, fontFamily: FONT.extrabold, marginBottom: 8 },
  pendingSubtitle: {
    color: COLORS.slate,
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 19,
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 24,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.amber,
  },
  refreshButtonText: { color: COLORS.amber, fontSize: 13.5, fontFamily: FONT.bold },
});
