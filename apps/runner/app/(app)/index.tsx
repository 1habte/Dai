import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useEffect, useRef, useState, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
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

const STOP_TYPE_ICONS: Record<StopType, keyof typeof Ionicons.glyphMap> = {
  pickup: "storefront-outline",
  dropoff: "location-outline",
  service_location: "briefcase-outline",
};

const AUTO_ACCEPT_STORAGE_KEY = "dai:runner:auto-accept";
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

// Straight-line distance from the runner's current fix to a stop — not the
// driving distance RunnerMap's route line follows, but good enough for "is
// this nearby" at a glance on the offer screen, and cheap enough to compute
// for every stop on every render without hitting the Directions API for a
// job that might get rejected a second later.
function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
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
  // Persisted locally — skips the manual Accept tap entirely and takes the
  // next offer the instant it appears. Purely a client-side convenience
  // (see accept-on-arrival effect below); there's nothing to sync with the
  // backend since it never changes what "available" means for anyone else.
  const [autoAccept, setAutoAccept] = useState(false);
  // Tracks what's already been seen so a fresh poll only alerts on genuinely
  // NEW jobs, not the same ones still sitting there — null until the first
  // poll resolves, so that first read never itself counts as "new".
  const knownJobIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(AUTO_ACCEPT_STORAGE_KEY).then((v) => {
      if (v != null) setAutoAccept(v === "1");
    });
  }, []);

  function toggleAutoAccept(next: boolean) {
    setAutoAccept(next);
    AsyncStorage.setItem(AUTO_ACCEPT_STORAGE_KEY, next ? "1" : "0");
  }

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

  // The incoming-job screen itself, showing up right on Home with full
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

  // Fires the instant a fresh offer lands while auto-accept is on — no
  // offer screen shown at all, matching how a manual tap would behave, just
  // without the tap.
  useEffect(() => {
    if (autoAccept && featured && acting === null) {
      accept();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAccept, featured?.id]);

  if (!runner) return null;

  const sortedStops = featured ? [...featured.stops].sort((a, b) => a.order - b.order) : [];

  return (
    <View style={styles.container}>
      <View style={styles.mapArea}>
        <RunnerMap myLocation={myLocation} statusLabel={isOnline ? "You're Active" : undefined} />

        <View style={[styles.topRow, { top: 16 + insets.top }]}>
          <Text style={styles.title}>{profile?.fullName ? `Hi, ${profile.fullName.split(" ")[0]}` : "Home"}</Text>
          <Switch
            value={isOnline}
            onValueChange={toggle}
            trackColor={{ false: "#D8DCE1", true: COLORS.green }}
            thumbColor={COLORS.white}
          />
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
        </View>
      </View>

      {isOnline && !activeErrand && (
        <View style={[styles.dockedPanel, { paddingBottom: 12 + insets.bottom }]}>
          <View style={styles.dockedRow}>
            <View style={styles.dockedIconWrap}>
              <Ionicons name="flash" size={16} color={COLORS.amber} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.dockedLabel}>Auto-accept jobs</Text>
              <Text style={styles.dockedSub}>New offers are accepted for you automatically</Text>
            </View>
            <Switch
              value={autoAccept}
              onValueChange={toggleAutoAccept}
              trackColor={{ false: "#D8DCE1", true: COLORS.green }}
              thumbColor={COLORS.white}
            />
          </View>
        </View>
      )}

      <BottomNav active="home" />

      {featured && !autoAccept && (
        <View style={styles.incomingScreen}>
          <View style={[styles.incomingHeader, { paddingTop: 14 + insets.top }]}>
            <Text style={styles.incomingTitle}>New Order</Text>
            <Pressable onPress={reject} disabled={acting !== null} hitSlop={10}>
              <Text style={styles.incomingReject}>Reject</Text>
            </Pressable>
          </View>

          <RunnerMap
            myLocation={myLocation}
            stops={sortedStops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, type: s.type, completedAt: null }))}
            height={220}
          />

          <ScrollView style={styles.incomingBody} contentContainerStyle={styles.incomingBodyContent}>
            <Text style={styles.incomingSectionLabel}>Order Details</Text>
            {sortedStops.map((stop, i) => (
              <View key={stop.id} style={styles.incomingStopRow}>
                <View style={styles.incomingStopIconWrap}>
                  <Ionicons name={STOP_TYPE_ICONS[stop.type]} size={16} color={COLORS.navy} />
                </View>
                <View style={styles.incomingStopTextCol}>
                  <Text style={styles.incomingStopKind}>{STOP_TYPE_LABELS[stop.type] ?? `Stop ${i + 1}`}</Text>
                  <Text style={styles.incomingStopLabel} numberOfLines={2}>
                    {stop.label ?? "Location not set"}
                  </Text>
                </View>
                {myLocation && (
                  <Text style={styles.incomingStopDistance}>{haversineKm(myLocation, stop).toFixed(2)} km</Text>
                )}
              </View>
            ))}

            {featured.inputs[0] && (
              <>
                <View style={styles.incomingDivider} />
                <Text style={styles.incomingSectionLabel}>{TYPE_LABELS[featured.type] ?? featured.type}</Text>
                <Text style={styles.incomingDescription}>{featured.inputs[0].content}</Text>
              </>
            )}
          </ScrollView>

          <View style={[styles.incomingFooter, { paddingBottom: 16 + insets.bottom }]}>
            {jobError && <Text style={styles.errorText}>{jobError}</Text>}
            <View style={styles.incomingPayoutRow}>
              <Text style={styles.incomingPayoutLabel}>You&apos;ll earn</Text>
              <Text style={styles.incomingPayoutValue}>{fee(featured)} ETB</Text>
            </View>
            <Pressable
              style={[styles.incomingAcceptButton, acting !== null && styles.buttonDisabled]}
              onPress={accept}
              disabled={acting !== null}
            >
              {acting === "accept" ? (
                <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} />
              ) : (
                <Text style={styles.incomingAcceptText}>Accept</Text>
              )}
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  mapArea: { flex: 1 },
  topRow: {
    position: "absolute",
    left: 20,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    color: COLORS.navy,
    fontSize: 17,
    fontFamily: FONT.extrabold,
    textShadowColor: "rgba(255,255,255,0.9)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center" },
  bottomOverlay: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 20,
    gap: 16,
  },
  activeJobCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.lg,
    padding: 16,
    ...SHADOW.heavy,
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
  dockedPanel: {
    backgroundColor: COLORS.cream,
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  dockedRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  dockedIconWrap: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  dockedLabel: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.bold },
  dockedSub: { color: COLORS.slate, fontSize: 11, marginTop: 1 },
  buttonDisabled: { opacity: 0.5 },
  incomingScreen: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.bg,
    zIndex: 10,
    elevation: 10,
  },
  incomingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: COLORS.white,
  },
  incomingTitle: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold },
  incomingReject: { color: COLORS.amber, fontSize: 14.5, fontFamily: FONT.bold },
  incomingBody: { flex: 1 },
  incomingBodyContent: { padding: 20, paddingBottom: 32 },
  incomingSectionLabel: {
    color: COLORS.slate,
    fontSize: 11,
    fontFamily: FONT.extrabold,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  incomingStopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingBottom: 16,
  },
  incomingStopIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  incomingStopTextCol: { flex: 1 },
  incomingStopKind: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.bold },
  incomingStopLabel: { color: COLORS.slate, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  incomingStopDistance: { color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.bold },
  incomingDivider: { height: 1, backgroundColor: COLORS.border, marginBottom: 16 },
  incomingDescription: { color: COLORS.navy, fontSize: 13.5, lineHeight: 19 },
  incomingFooter: {
    padding: 20,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    ...SHADOW.heavy,
  },
  incomingPayoutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  incomingPayoutLabel: { color: COLORS.slate, fontSize: 13.5, fontFamily: FONT.semibold },
  incomingPayoutValue: { color: COLORS.amber, fontSize: 22, fontFamily: FONT.extrabold },
  incomingAcceptButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    alignItems: "center",
  },
  incomingAcceptText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
});
