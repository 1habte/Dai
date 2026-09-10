import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useEffect, useRef, useState, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect } from "expo-router";
import { useSession } from "../../context/session";
import { useRunnerProfile } from "../../context/runnerProfile";
import { setOnlineStatus, getMyTodayStats, type RunnerTodayStats } from "../../lib/runners";
import {
  acceptErrand,
  getMyActiveErrand,
  listAvailableErrands,
  type ActiveErrand,
  type AvailableErrand,
  type StopType,
} from "../../lib/errands";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav } from "../../components/BottomNav";
import { LoadingDots } from "../../components/LoadingDots";
import { RunnerMap } from "../../components/RunnerMap";
import { friendlyErrorMessage } from "../../lib/errorMessage";

const STOP_TYPE_LABELS: Record<StopType, string> = {
  pickup: "Pickup",
  dropoff: "Drop-off",
  service_location: "Service location",
};

// A short, tap-only pill that sits beside the "Hi, X" header title — a
// separate full-width drag pill read as a whole extra chunk of UI on a
// screen that's already a full-bleed map; this is meant to be glanced at
// and flicked, not deliberately swiped.
function OnlineToggle({ isOnline, onToggle }: { isOnline: boolean; onToggle: (next: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onToggle(!isOnline)}
      style={[styles.toggleCompact, isOnline ? styles.toggleCompactOn : styles.toggleCompactOff]}
    >
      <Ionicons name={isOnline ? "flash" : "flash-outline"} size={18} color={isOnline ? COLORS.white : COLORS.slate} />
      <Text style={[styles.toggleCompactText, isOnline && styles.toggleCompactTextOn]}>
        {isOnline ? "Online" : "Offline"}
      </Text>
    </Pressable>
  );
}

const POLL_MS = 8000;

const TYPE_LABELS: Record<string, string> = {
  custom_procurement: "Find & Buy",
  forgotten_essentials: "Forgotten Item",
  parcel_transport: "Parcel",
  document_service: "Print / Copy",
  queue_holding: "Queue Holding",
  service_dropoff: "Service Drop-off",
  multi_stop: "Multi-Stop",
  business_order: "Shop Order",
};

function fee(e: AvailableErrand) {
  return (Number(e.baseSourcingFeeEtb) + Number(e.distanceFeeEtb)).toLocaleString();
}

export default function RunnerHomeScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useSession();
  const { runner, refresh, myLocation, locationPermissionDenied } = useRunnerProfile();
  // Mirrors runner.isOnline but flips the instant the switch is tapped,
  // instead of waiting on the round-trip — that round-trip lag is what
  // read as "the toggle is slow." Reverted only if the request fails.
  const [isOnline, setIsOnline] = useState(runner?.isOnline ?? false);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [activeErrand, setActiveErrand] = useState<ActiveErrand | null>(null);
  const [available, setAvailable] = useState<AvailableErrand[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [acting, setActing] = useState<"accept" | "reject" | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [stats, setStats] = useState<RunnerTodayStats | null>(null);
  // Tracks what's already been seen so a fresh poll only alerts on genuinely
  // NEW jobs, not the same ones still sitting there — null until the first
  // poll resolves, so that first read never itself counts as "new".
  const knownJobIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (runner) setIsOnline(runner.isOnline);
  }, [runner?.isOnline]);

  const refreshStats = useCallback(() => {
    getMyTodayStats()
      .then(setStats)
      .catch(() => {
        // Home just falls back to its zero-state dashes — not worth its own error banner.
      });
  }, []);

  useFocusEffect(
    useCallback(() => {
      getMyActiveErrand()
        .then(setActiveErrand)
        .catch(() => setActiveErrand(null));
      refreshStats();
    }, [refreshStats]),
  );

  // The incoming-job card itself, showing up right on Home with full
  // details and Accept/Reject, IS the alert — a sound plays alongside it,
  // but there's no separate push notification you'd have to go dig up.
  useEffect(() => {
    if (!isOnline || activeErrand) {
      knownJobIds.current = null;
      setAvailable([]);
      return;
    }

    let cancelled = false;

    async function poll() {
      try {
        const jobs = await listAvailableErrands();
        if (cancelled) return;
        const ids = new Set(jobs.map((j) => j.id));
        if (knownJobIds.current) {
          const hasNew = jobs.some((j) => !knownJobIds.current!.has(j.id));
          if (hasNew) {
            const { status } = await Notifications.getPermissionsAsync();
            const granted = status === "granted" ? true : (await Notifications.requestPermissionsAsync()).status === "granted";
            if (granted) {
              Notifications.scheduleNotificationAsync({
                content: { title: "New errand nearby", body: "A new job just became available.", sound: true },
                trigger: null,
              });
            }
          }
        }
        knownJobIds.current = ids;
        setAvailable(jobs);
      } catch {
        // A failed poll just tries again next tick — no need to surface this.
      }
    }

    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isOnline, activeErrand]);

  async function toggle(next: boolean) {
    setIsOnline(next);
    setToggleError(null);
    try {
      await setOnlineStatus(next);
      await refresh();
      refreshStats();
    } catch (err) {
      setIsOnline(!next);
      setToggleError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not update your status"));
    }
  }

  const featured = available.find((j) => !dismissedIds.has(j.id)) ?? null;

  async function accept() {
    if (!featured) return;
    setActing("accept");
    setJobError(null);
    try {
      setActiveErrand(await acceptErrand(featured.id));
    } catch (err) {
      setJobError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not accept this job"));
    } finally {
      setActing(null);
    }
  }

  // Purely local — the job stays available to every other online runner.
  // There's no "I'm not interested" concept on the backend, just this
  // runner's own view of the feed moving on to the next one.
  function reject() {
    if (!featured) return;
    setDismissedIds((prev) => new Set(prev).add(featured.id));
  }

  if (!runner) return null;

  return (
    <View style={styles.container}>
      <View style={styles.mapArea}>
        <RunnerMap myLocation={myLocation} />

        <View style={[styles.headerOverlay, { top: 16 + insets.top }]}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerLeft}>
              <Image source={require("../../assets/dai_mark_red.png")} style={styles.brandMark} resizeMode="contain" />
              <Text style={styles.title}>{profile?.fullName ? `Hi, ${profile.fullName.split(" ")[0]}` : "Home"}</Text>
            </View>
            <OnlineToggle isOnline={isOnline} onToggle={toggle} />
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{stats ? stats.deliveries : "—"}</Text>
              <Text style={styles.statLabel}>Deliveries</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{stats ? stats.onlineHours.toFixed(1) : "—"}</Text>
              <Text style={styles.statLabel}>Hrs online</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{stats ? Math.round(stats.earningsEtb).toLocaleString() : "—"}</Text>
              <Text style={styles.statLabel}>ETB today</Text>
            </View>
          </View>
        </View>

        <View style={styles.bottomOverlay}>
          {toggleError && <Text style={styles.errorText}>{toggleError}</Text>}
          {locationPermissionDenied && (
            <Text style={styles.errorText}>
              Location access is off — enable it in Settings so customers can see you on the map.
            </Text>
          )}

          {activeErrand && (
            <Pressable style={styles.activeJobCard} onPress={() => router.push("/jobs")}>
              <View style={styles.activeJobIconWrap}>
                <Ionicons name="navigate" size={20} color={COLORS.white} />
              </View>
              <View style={styles.activeJobTextCol}>
                <Text style={styles.activeJobTitle}>You have an active job</Text>
                <Text style={styles.activeJobSubtitle}>Tap to view stops and update status</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.white} />
            </Pressable>
          )}

          {featured && (
            <View style={styles.jobCard}>
              <Text style={styles.jobCardEyebrow}>New Errand Nearby</Text>
              <View style={styles.jobCardHeader}>
                <Text style={styles.jobType}>{TYPE_LABELS[featured.type] ?? featured.type}</Text>
                <Text style={styles.jobFee}>{fee(featured)} ETB</Text>
              </View>
              <View style={styles.jobCustomerRow}>
                <Ionicons name="person-circle-outline" size={15} color={COLORS.slate} />
                <Text style={styles.jobCustomerText}>{featured.customer.fullName ?? "Customer"}</Text>
              </View>

              {featured.inputs[0] && (
                <Text style={styles.jobDescription} numberOfLines={3}>
                  {featured.inputs[0].content}
                </Text>
              )}

              <View style={styles.jobStopsList}>
                {[...featured.stops]
                  .sort((a, b) => a.order - b.order)
                  .map((stop, i) => (
                    <View key={stop.id} style={styles.jobStopRow}>
                      <View style={[styles.jobStopDot, stop.type === "dropoff" && styles.jobStopDotDropoff]} />
                      <Text style={styles.jobStopKind}>{STOP_TYPE_LABELS[stop.type] ?? `Stop ${i + 1}`}</Text>
                      <Text style={styles.jobStopText} numberOfLines={1}>
                        {stop.label ?? "Location not set"}
                      </Text>
                    </View>
                  ))}
              </View>

              {jobError && <Text style={styles.errorText}>{jobError}</Text>}

              <View style={styles.jobActionsRow}>
                <Pressable
                  style={[styles.rejectButton, acting !== null && styles.buttonDisabled]}
                  onPress={reject}
                  disabled={acting !== null}
                >
                  <Text style={styles.rejectButtonText}>Reject</Text>
                </Pressable>
                <Pressable
                  style={[styles.acceptButton, acting !== null && styles.buttonDisabled]}
                  onPress={accept}
                  disabled={acting !== null}
                >
                  {acting === "accept" ? (
                    <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} />
                  ) : (
                    <Text style={styles.acceptButtonText}>Accept</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>

      <BottomNav active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  mapArea: { flex: 1 },
  headerOverlay: {
    position: "absolute",
    left: 20,
    right: 20,
    backgroundColor: COLORS.cream,
    borderRadius: RADIUS.lg,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...SHADOW.heavy,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: { flexShrink: 1 },
  brandMark: { width: 42, height: 18, marginBottom: 4 },
  eyebrow: { color: COLORS.slate, fontSize: 11, fontFamily: FONT.bold, letterSpacing: 1 },
  title: { color: COLORS.navy, fontSize: 20, fontFamily: FONT.extrabold },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  statCell: { flex: 1, alignItems: "center" },
  statDivider: { width: 1, height: 28, backgroundColor: COLORS.border },
  statValue: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.extrabold },
  statLabel: { color: COLORS.slate, fontSize: 10.5, fontFamily: FONT.semibold, marginTop: 2 },
  bottomOverlay: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 20,
    gap: 16,
  },
  toggleCompact: {
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    flexShrink: 0,
  },
  toggleCompactOn: { backgroundColor: COLORS.green },
  toggleCompactOff: { backgroundColor: "#E7EAEE" },
  toggleCompactText: { fontSize: 11, fontFamily: FONT.bold, color: COLORS.slate },
  toggleCompactTextOn: { color: COLORS.white },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center" },
  activeJobCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.lg,
    padding: 16,
  },
  activeJobIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  activeJobTextCol: { flex: 1 },
  activeJobTitle: { color: COLORS.white, fontSize: 14, fontFamily: FONT.bold },
  activeJobSubtitle: { color: "rgba(255,255,255,0.85)", fontSize: 11.5, marginTop: 2 },
  jobCard: {
    backgroundColor: COLORS.cream,
    borderRadius: RADIUS.lg,
    padding: 18,
    borderWidth: 1.5,
    borderColor: COLORS.amberBorder,
    ...SHADOW.heavy,
  },
  jobCardEyebrow: {
    color: COLORS.amber,
    fontSize: 10.5,
    fontFamily: FONT.extrabold,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  jobCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  jobType: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.extrabold },
  jobFee: { color: COLORS.amber, fontSize: 17, fontFamily: FONT.extrabold },
  jobCustomerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  jobCustomerText: { color: COLORS.slate, fontSize: 12.5, fontFamily: FONT.semibold },
  jobDescription: { color: COLORS.slate, fontSize: 13, lineHeight: 18, marginBottom: 10 },
  jobStopsList: { gap: 8, marginBottom: 16 },
  jobStopRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  jobStopDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: COLORS.navy, flexShrink: 0 },
  jobStopDotDropoff: { backgroundColor: COLORS.amber },
  jobStopKind: { color: COLORS.navy, fontSize: 11.5, fontFamily: FONT.bold, width: 92, flexShrink: 0 },
  jobStopText: { flex: 1, color: COLORS.slate, fontSize: 12.5 },
  jobActionsRow: { flexDirection: "row", gap: 10 },
  rejectButton: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.amberBorder,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: "center",
  },
  rejectButtonText: { color: COLORS.amber, fontSize: 14, fontFamily: FONT.bold },
  acceptButton: {
    flex: 1,
    backgroundColor: COLORS.green,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: "center",
  },
  acceptButtonText: { color: COLORS.white, fontSize: 14, fontFamily: FONT.bold },
  buttonDisabled: { opacity: 0.5 },
});
