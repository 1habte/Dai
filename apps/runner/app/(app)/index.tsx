import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useEffect, useRef, useState, useCallback } from "react";
import { Image, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect } from "expo-router";
import { useSession } from "../../context/session";
import { useRunnerProfile } from "../../context/runnerProfile";
import { setOnlineStatus } from "../../lib/runners";
import {
  acceptErrand,
  getMyActiveErrand,
  listAvailableErrands,
  type ActiveErrand,
  type AvailableErrand,
} from "../../lib/errands";
import { BottomNav } from "../../components/BottomNav";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";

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
  const { profile } = useSession();
  const { runner, refresh } = useRunnerProfile();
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
  // Tracks what's already been seen so a fresh poll only alerts on genuinely
  // NEW jobs, not the same ones still sitting there — null until the first
  // poll resolves, so that first read never itself counts as "new".
  const knownJobIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (runner) setIsOnline(runner.isOnline);
  }, [runner?.isOnline]);

  useFocusEffect(
    useCallback(() => {
      getMyActiveErrand()
        .then(setActiveErrand)
        .catch(() => setActiveErrand(null));
    }, []),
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
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image source={require("../../assets/runnr_mark.png")} style={styles.brandMark} resizeMode="contain" />
          <Text style={styles.eyebrow}>RUNNR PRO</Text>
        </View>
        <Text style={styles.title}>{profile?.fullName ? `Hi, ${profile.fullName.split(" ")[0]}` : "Home"}</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View style={styles.statusLabelRow}>
              <View style={[styles.statusDot, isOnline && styles.statusDotOnline]} />
              <Text style={styles.statusLabel}>{isOnline ? "You're Online" : "You're Offline"}</Text>
            </View>
            <Switch
              value={isOnline}
              onValueChange={toggle}
              trackColor={{ true: COLORS.amber, false: "#3A5170" }}
              thumbColor={COLORS.white}
            />
          </View>
        </View>

        {toggleError && <Text style={styles.errorText}>{toggleError}</Text>}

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
            {featured.inputs[0] && (
              <Text style={styles.jobDescription} numberOfLines={3}>
                {featured.inputs[0].content}
              </Text>
            )}
            <View style={styles.jobStopRow}>
              <Ionicons name="location-outline" size={14} color={COLORS.slate} />
              <Text style={styles.jobStopText} numberOfLines={1}>
                {(featured.stops.find((s) => s.type === "dropoff") ?? featured.stops[featured.stops.length - 1])
                  ?.label ?? "Location not set"}
              </Text>
            </View>

            {jobError && <Text style={styles.errorText}>{jobError}</Text>}

            <View style={styles.jobActionsRow}>
              <Pressable style={[styles.rejectButton, acting !== null && styles.buttonDisabled]} onPress={reject} disabled={acting !== null}>
                <Text style={styles.rejectButtonText}>Reject</Text>
              </Pressable>
              <Pressable style={[styles.acceptButton, acting !== null && styles.buttonDisabled]} onPress={accept} disabled={acting !== null}>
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

      <BottomNav active="home" />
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
  body: { flex: 1, paddingHorizontal: 20, gap: 16 },
  statusCard: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.lg,
    padding: 20,
  },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusLabelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#5A6C82" },
  statusDotOnline: { backgroundColor: COLORS.amber },
  statusLabel: { color: COLORS.white, fontSize: 17, fontFamily: FONT.bold },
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
    backgroundColor: COLORS.white,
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
  jobDescription: { color: COLORS.slate, fontSize: 13, lineHeight: 18, marginBottom: 10 },
  jobStopRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 16 },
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
