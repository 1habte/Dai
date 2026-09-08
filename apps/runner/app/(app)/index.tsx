import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useSession } from "../../context/session";
import {
  applyAsRunner,
  getMyRunnerProfile,
  setOnlineStatus,
  type RunnerProfile,
  type VehicleType,
} from "../../lib/runners";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";

const VEHICLES: { key: VehicleType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "motorbike", label: "Motorbike", icon: "car-sport-outline" },
  { key: "bicycle", label: "Bicycle", icon: "bicycle-outline" },
  { key: "on_foot", label: "On Foot", icon: "walk-outline" },
  { key: "car", label: "Car", icon: "car-outline" },
];

export default function RunnerHomeScreen() {
  const { profile, signOut } = useSession();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runner, setRunner] = useState<RunnerProfile | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setRunner(await getMyRunnerProfile());
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not load your account"));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <LoadingDots />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={load}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  if (!runner || runner.applicationStatus === "rejected") {
    return <ApplyScreen rejected={!!runner} onApplied={setRunner} name={profile?.fullName} onSignOut={signOut} />;
  }

  if (runner.applicationStatus === "pending") {
    return <PendingScreen onSignOut={signOut} />;
  }

  return <OnlineHomeScreen runner={runner} onChange={setRunner} onSignOut={signOut} />;
}

function ApplyScreen({
  rejected,
  name,
  onApplied,
  onSignOut,
}: {
  rejected: boolean;
  name?: string | null;
  onApplied: (r: RunnerProfile) => void;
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
      onApplied(await applyAsRunner(vehicle));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not submit your application"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerGreeting}>{name ? `Hi, ${name.split(" ")[0]}` : "Welcome"}</Text>
        <Text style={styles.headerTitle}>{rejected ? "Reapply as a Runner" : "Become a Runner"}</Text>
      </View>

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

function PendingScreen({ onSignOut }: { onSignOut: () => Promise<void> }) {
  return (
    <View style={styles.centered}>
      <View style={styles.pendingIconWrap}>
        <Ionicons name="time-outline" size={32} color={COLORS.amber} />
      </View>
      <Text style={styles.pendingTitle}>Application Pending</Text>
      <Text style={styles.pendingSubtitle}>
        We're reviewing your runner application. This usually doesn't take long — check back soon.
      </Text>
      <Pressable style={styles.signOutLink} onPress={onSignOut}>
        <Text style={styles.signOutLinkText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

function OnlineHomeScreen({
  runner,
  onChange,
  onSignOut,
}: {
  runner: RunnerProfile;
  onChange: (r: RunnerProfile) => void;
  onSignOut: () => Promise<void>;
}) {
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(next: boolean) {
    setError(null);
    setToggling(true);
    try {
      onChange(await setOnlineStatus(next));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not update your status"));
    } finally {
      setToggling(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerGreeting}>RUNNR</Text>
        <Text style={styles.headerTitle}>Runner</Text>
      </View>

      <View style={styles.statusCard}>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>{runner.isOnline ? "You're Online" : "You're Offline"}</Text>
          <Switch
            value={runner.isOnline}
            onValueChange={toggle}
            disabled={toggling}
            trackColor={{ true: COLORS.amber, false: COLORS.border }}
            thumbColor={COLORS.white}
          />
        </View>
        <Text style={styles.statusHint}>
          {runner.isOnline ? "Waiting for nearby errands…" : "Go online to receive dispatch requests"}
        </Text>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.statRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{runner.rating.toFixed(1)}</Text>
          <Text style={styles.statLabel}>Rating</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{Number(runner.floatBalanceEtb).toLocaleString()} ETB</Text>
          <Text style={styles.statLabel}>Float Balance</Text>
        </View>
      </View>

      <Pressable style={styles.signOutLink} onPress={onSignOut}>
        <Text style={styles.signOutLinkText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 20, paddingTop: 60 },
  centered: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  header: { marginBottom: 24 },
  headerGreeting: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
  headerTitle: { color: COLORS.navy, fontSize: 24, fontFamily: FONT.extrabold, marginTop: 2 },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center", marginBottom: 14 },
  retryButton: {
    marginTop: 16,
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  retryButtonText: { color: COLORS.white, fontFamily: FONT.bold, fontSize: 13.5 },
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
  vehicleGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 20 },
  vehicleCard: {
    width: "47%",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingVertical: 20,
    ...SHADOW.card,
  },
  vehicleCardActive: { borderColor: COLORS.amber, backgroundColor: COLORS.amberSoft },
  vehicleLabel: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
  vehicleLabelActive: { color: COLORS.navy, fontFamily: FONT.bold },
  primaryButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 15,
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
  statusCard: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.lg,
    padding: 20,
    marginBottom: 16,
  },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusLabel: { color: COLORS.white, fontSize: 17, fontFamily: FONT.bold },
  statusHint: { color: "#B9C4D0", fontSize: 12.5, marginTop: 10 },
  statRow: { flexDirection: "row", gap: 12 },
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
});
