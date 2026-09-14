import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useSession } from "../../context/session";
import { useRunnerProfile } from "../../context/runnerProfile";
import { applyAsRunner, type VehicleType } from "../../lib/runners";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

const VEHICLES: { key: VehicleType; labelKey: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "motorbike", labelKey: "profile.motorbike", icon: "car-sport-outline" },
  { key: "bicycle", labelKey: "profile.bicycle", icon: "bicycle-outline" },
  { key: "on_foot", labelKey: "profile.onFoot", icon: "walk-outline" },
  { key: "car", labelKey: "profile.car", icon: "car-outline" },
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
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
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
    <ScrollView
      style={styles.scrollArea}
      contentContainerStyle={[styles.container, { paddingBottom: 24 + insets.bottom }]}
    >
      {/* This screen's background is light (COLORS.bg), unlike the other
          auth screens — the red mark, not the white one, so it's actually
          visible here. */}
      <Image source={require("../../assets/dai_mark_red.png")} style={styles.mark} resizeMode="contain" />
      <Text style={[styles.greeting, { fontFamily: font("semibold") }]}>
        {name ? t("apply.greeting", { name: name.split(" ")[0] }) : t("apply.greetingFallback")}
      </Text>
      <Text style={[styles.title, { fontFamily: font("extrabold") }]}>
        {rejected ? t("apply.reapplyAsARunner") : t("apply.becomeARunner")}
      </Text>

      {rejected && (
        <View style={styles.rejectedBanner}>
          <Ionicons name="close-circle-outline" size={18} color={COLORS.red} />
          <Text style={[styles.rejectedBannerText, { fontFamily: font("semibold") }]}>
            {t("apply.rejectedBanner")}
          </Text>
        </View>
      )}

      <Text style={[styles.sectionLabel, { fontFamily: font("bold") }]}>{t("apply.whatDoYouRide")}</Text>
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
              <Text
                style={[
                  styles.vehicleLabel,
                  active && styles.vehicleLabelActive,
                  { fontFamily: font(active ? "bold" : "semibold") },
                ]}
              >
                {t(v.labelKey)}
              </Text>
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
          <Text style={[styles.primaryButtonText, { fontFamily: font("bold") }]}>
            {t("apply.submitApplication")}
          </Text>
        )}
      </Pressable>

      <Pressable style={styles.signOutLink} onPress={onSignOut}>
        <Text style={[styles.signOutLinkText, { fontFamily: font("semibold") }]}>{t("apply.signOut")}</Text>
      </Pressable>
    </ScrollView>
  );
}

function PendingScreen({
  onSignOut,
  onRefresh,
}: {
  onSignOut: () => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <View style={[styles.centered, { paddingBottom: 32 + insets.bottom }]}>
      <View style={styles.pendingIconWrap}>
        <Ionicons name="time-outline" size={32} color={COLORS.amber} />
      </View>
      <Text style={[styles.pendingTitle, { fontFamily: font("extrabold") }]}>{t("apply.pendingTitle")}</Text>
      <Text style={[styles.pendingSubtitle, { fontFamily: font("regular") }]}>{t("apply.pendingSubtitle")}</Text>
      <Pressable style={styles.refreshButton} onPress={handleRefresh} disabled={refreshing}>
        {refreshing ? (
          <LoadingDots size={4} colors={[COLORS.amber, COLORS.amber, COLORS.amber]} />
        ) : (
          <Ionicons name="sync" size={16} color={COLORS.amber} />
        )}
        <Text style={[styles.refreshButtonText, { fontFamily: font("bold") }]}>
          {refreshing ? t("apply.checking") : t("apply.checkAgain")}
        </Text>
      </Pressable>
      <Pressable style={styles.signOutLink} onPress={onSignOut}>
        <Text style={[styles.signOutLinkText, { fontFamily: font("semibold") }]}>{t("apply.signOut")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollArea: { flex: 1, backgroundColor: COLORS.bg },
  container: { backgroundColor: COLORS.bg, padding: 24, paddingTop: 70, flexGrow: 1 },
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
