import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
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
import { useTranslation } from "react-i18next";
import { LoadingDots } from "../../components/LoadingDots";
import { RunnerMap } from "../../components/RunnerMap";
import { ActiveJobView } from "../../components/ActiveJobView";
import { VoiceNotePlayer } from "../../components/VoiceNotePlayer";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";
import { readCache, writeCache } from "../../lib/cache";

const HOME_ACTIVE_CACHE_KEY = "home_active_errand";
const HOME_AVAILABLE_CACHE_KEY = "home_available_errands";

const STOP_TYPE_LABELS: Record<StopType, string> = {
  pickup: "Pickup",
  dropoff: "Drop-off",
  service_location: "Service location",
};

// One consistent map-pin icon for every stop type — a per-type icon set
// (storefront for pickup, briefcase for a service stop, etc.) read as
// cluttered next to each other; a stop is a place on the map first.
const STOP_TYPE_ICON: keyof typeof Ionicons.glyphMap = "location-outline";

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

// A custom-drawn switch instead of the platform <Switch> — the native one's
// look is skinned by the OS/vendor (Samsung's One UI switch looks nothing
// like a Pixel's), which drifted from the exact rounded pill + white knob
// look asked for here. This renders the same on every device.
function ToggleSwitch({ value, onValueChange }: { value: boolean; onValueChange: (next: boolean) => void }) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: value ? 1 : 0, duration: 180, useNativeDriver: false }).start();
  }, [value, anim]);
  const knobLeft = anim.interpolate({ inputRange: [0, 1], outputRange: [3, 23] });
  const trackColor = anim.interpolate({ inputRange: [0, 1], outputRange: ["#D8DCE1", COLORS.green] });
  return (
    <Pressable onPress={() => onValueChange(!value)} hitSlop={8}>
      <Animated.View style={[styles.switchTrack, { backgroundColor: trackColor }]}>
        <Animated.View style={[styles.switchKnob, { left: knobLeft }]} />
      </Animated.View>
    </Pressable>
  );
}

export default function RunnerHomeScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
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
  const [activeError, setActiveError] = useState<string | null>(null);

  useEffect(() => {
    if (runner) setIsOnline(runner.isOnline);
  }, [runner?.isOnline]);

  // Shows last-known data instantly on mount instead of nothing while the
  // real fetches below are in flight — same pattern as Jobs' own cache.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      readCache<ActiveErrand | null>(HOME_ACTIVE_CACHE_KEY),
      readCache<AvailableErrand[]>(HOME_AVAILABLE_CACHE_KEY),
    ]).then(([cachedActive, cachedAvailable]) => {
      if (cancelled) return;
      if (cachedActive) setActiveErrand(cachedActive);
      if (cachedAvailable) setAvailable(cachedAvailable);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      getMyActiveErrand()
        .then((data) => {
          setActiveErrand(data);
          writeCache(HOME_ACTIVE_CACHE_KEY, data);
        })
        .catch(() => setActiveErrand(null));
    }, []),
  );

  // A new job now triggers a real push notification from the backend (with
  // sound, even in the foreground per this app's own notification handler —
  // see app/_layout.tsx), so this no longer also schedules its own local
  // one on top of it; that used to mean a runner with the app open got two
  // separate "new job" alerts for the same job.
  useEffect(() => {
    if (!isOnline || activeErrand) {
      setAvailable([]);
      return;
    }

    let cancelled = false;

    async function poll() {
      try {
        const jobs = await listAvailableErrands();
        if (cancelled) return;
        setAvailable(jobs);
        writeCache(HOME_AVAILABLE_CACHE_KEY, jobs);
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

  const [manualRefreshing, setManualRefreshing] = useState(false);

  async function handleRefresh() {
    setManualRefreshing(true);
    try {
      await refresh();
      setActiveErrand(await getMyActiveErrand());
    } catch {
      // Best-effort — the regular polling/error paths still cover real failures.
    } finally {
      setManualRefreshing(false);
    }
  }

  const featured = available.find((j) => !dismissedIds.has(j.id)) ?? null;

  // Every open stop across every currently-available job — shown as a heat
  // layer while idle so a runner with nothing incoming can see where demand
  // actually is right now instead of just waiting wherever they're parked.
  // Memoized on `available` itself: this component re-renders on every live
  // location tick (every few seconds), and a fresh array here on each of
  // those renders defeated RunnerMap's own memoization downstream, causing
  // the heatmap layer to flicker continuously instead of only updating when
  // the job list actually changes.
  const demandPoints = useMemo(
    () => available.flatMap((j) => j.stops.map((s) => ({ lat: s.lat, lng: s.lng }))),
    [available],
  );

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

  const sortedStops = featured ? [...featured.stops].sort((a, b) => a.order - b.order) : [];

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 12 + insets.top }]}>
        <Pressable onPress={() => router.push("/profile")} hitSlop={10}>
          <Ionicons name="menu" size={24} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.title, { fontFamily: font("extrabold") }]}>
          {isOnline ? t("home.connected") : t("home.offline")}
        </Text>
        <Pressable onPress={handleRefresh} disabled={manualRefreshing} hitSlop={10} style={styles.refreshButton}>
          <Ionicons name="sync" size={20} color={COLORS.navy} />
        </Pressable>
        <ToggleSwitch value={isOnline} onValueChange={toggle} />
      </View>

      {manualRefreshing && (
        <View style={styles.refreshOverlay} pointerEvents="none">
          <LoadingDots colors={[COLORS.amber, COLORS.amber, COLORS.amber]} />
        </View>
      )}

      {activeErrand ? (
        <ActiveJobView
          errand={activeErrand}
          onChange={setActiveErrand}
          onError={setActiveError}
          error={activeError}
          onFinish={() => setActiveErrand(null)}
        />
      ) : (
        <View style={styles.mapArea}>
          <RunnerMap myLocation={myLocation} demandPoints={demandPoints} />

          {demandPoints.length > 0 && (
            <View style={styles.demandLegend}>
              <View style={styles.demandLegendDot} />
              <Text style={[styles.demandLegendText, { fontFamily: font("bold") }]}>{t("home.demand")}</Text>
            </View>
          )}

          <View style={[styles.bottomOverlay, { bottom: 20 + insets.bottom }]}>
            {toggleError && <Text style={styles.errorText}>{toggleError}</Text>}
            {locationPermissionDenied && (
              <Text style={[styles.errorText, { fontFamily: font("semibold") }]}>
                {t("home.locationOffWarning")}
              </Text>
            )}
          </View>
        </View>
      )}

      {featured && (
        <View style={styles.incomingScreen}>
          <View style={[styles.incomingHeader, { paddingTop: 14 + insets.top }]}>
            <Text style={[styles.incomingTitle, { fontFamily: font("extrabold") }]}>{t("home.newOrder")}</Text>
          </View>

          <RunnerMap
            myLocation={myLocation}
            stops={sortedStops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, type: s.type, completedAt: null }))}
            height={220}
          />

          <ScrollView style={styles.incomingBody} contentContainerStyle={styles.incomingBodyContent}>
            <Text style={[styles.incomingSectionLabel, { fontFamily: font("bold") }]}>{t("home.orderDetails")}</Text>
            <View style={styles.incomingCard}>
              {sortedStops.map((stop, i) => (
                <View
                  key={stop.id}
                  style={[styles.incomingStopRow, i === sortedStops.length - 1 && styles.incomingStopRowLast]}
                >
                  <View style={styles.incomingStopIconWrap}>
                    <Ionicons name={STOP_TYPE_ICON} size={16} color={COLORS.navy} />
                  </View>
                  <View style={styles.incomingStopTextCol}>
                    <Text style={[styles.incomingStopKind, { fontFamily: font("bold") }]}>
                      {STOP_TYPE_LABELS[stop.type] ?? `Stop ${i + 1}`}
                    </Text>
                    <Text style={styles.incomingStopLabel} numberOfLines={2}>
                      {stop.label ?? t("common.locationNotSet")}
                    </Text>
                  </View>
                  {myLocation && (
                    <Text style={[styles.incomingStopDistance, { fontFamily: font("bold") }]}>
                      {haversineKm(myLocation, stop).toFixed(2)} km
                    </Text>
                  )}
                </View>
              ))}
            </View>

            {featured.inputs.length > 0 && (
              <>
                <Text style={[styles.incomingSectionLabel, styles.incomingSectionLabelSpaced, { fontFamily: font("bold") }]}>
                  {TYPE_LABELS[featured.type] ?? featured.type}
                </Text>
                <View style={styles.incomingCard}>
                  {(() => {
                    const voiceUrl = featured.inputs.find((i) => i.kind === "voice_note")?.content;
                    return voiceUrl ? <VoiceNotePlayer uri={voiceUrl} /> : null;
                  })()}
                  {(() => {
                    const text = featured.inputs.find((i) => i.kind === "text")?.content;
                    return text ? <Text style={styles.incomingDescription}>{text}</Text> : null;
                  })()}
                </View>
              </>
            )}
          </ScrollView>

          <View style={[styles.incomingFooter, { paddingBottom: 16 + insets.bottom }]}>
            {jobError && <Text style={styles.errorText}>{jobError}</Text>}
            <View style={styles.incomingPayoutRow}>
              <Text style={[styles.incomingPayoutLabel, { fontFamily: font("semibold") }]}>{t("home.youllEarn")}</Text>
              <Text style={styles.incomingPayoutValue}>{fee(featured)} ETB</Text>
            </View>
            <View style={styles.incomingActionsRow}>
              <Pressable
                style={[styles.incomingRejectButton, acting !== null && styles.buttonDisabled]}
                onPress={reject}
                disabled={acting !== null}
              >
                <Text style={[styles.incomingRejectText, { fontFamily: font("bold") }]}>{t("home.reject")}</Text>
              </Pressable>
              <Pressable
                style={[styles.incomingAcceptButton, acting !== null && styles.buttonDisabled]}
                onPress={accept}
                disabled={acting !== null}
              >
                {acting === "accept" ? (
                  <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} />
                ) : (
                  <Text style={[styles.incomingAcceptText, { fontFamily: font("bold") }]}>{t("home.accept")}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    paddingHorizontal: 20,
    paddingBottom: 28,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { flex: 1, color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold },
  refreshButton: { width: 20, height: 20, alignItems: "center", justifyContent: "center" },
  refreshOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  switchTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
  },
  switchKnob: {
    position: "absolute",
    top: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    ...SHADOW.card,
  },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center" },
  mapArea: { flex: 1 },
  demandLegend: {
    position: "absolute",
    top: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
    ...SHADOW.card,
  },
  demandLegendDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.amber },
  demandLegendText: { color: COLORS.navy, fontSize: 11.5, fontFamily: FONT.bold },
  bottomOverlay: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 20,
    gap: 16,
  },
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
    paddingBottom: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    ...SHADOW.card,
  },
  incomingTitle: { color: COLORS.navy, fontSize: 18, fontFamily: FONT.extrabold },
  incomingBody: { flex: 1 },
  incomingBodyContent: { padding: 20, paddingBottom: 32 },
  incomingSectionLabel: {
    color: COLORS.slate,
    fontSize: 11,
    fontFamily: FONT.extrabold,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  incomingSectionLabelSpaced: { marginTop: 18 },
  incomingCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 14,
    ...SHADOW.card,
  },
  incomingStopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  incomingStopRowLast: { borderBottomWidth: 0 },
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
  incomingDescription: { color: COLORS.navy, fontSize: 13.5, lineHeight: 19, paddingVertical: 14 },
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
  incomingActionsRow: { flexDirection: "row", gap: 12 },
  incomingRejectButton: {
    flex: 1,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    alignItems: "center",
  },
  incomingRejectText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
  incomingAcceptButton: {
    flex: 1,
    backgroundColor: COLORS.green,
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    alignItems: "center",
  },
  incomingAcceptText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
});
