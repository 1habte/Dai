import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useEffect, useRef, useState, useCallback } from "react";
import { Animated, Image, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect } from "expo-router";
import { useSession } from "../../context/session";
import { useRunnerProfile } from "../../context/runnerProfile";
import { setOnlineStatus } from "../../lib/runners";
import { getMyActiveErrand, listAvailableErrands, type ActiveErrand } from "../../lib/errands";
import { BottomNav } from "../../components/BottomNav";
import { friendlyErrorMessage } from "../../lib/errorMessage";

const POLL_MS = 8000;

export default function RunnerHomeScreen() {
  const { profile } = useSession();
  const { runner, refresh } = useRunnerProfile();
  // Mirrors runner.isOnline but flips the instant the switch is tapped,
  // instead of waiting on the round-trip — that round-trip lag is what
  // read as "the toggle is slow." Reverted only if the request fails.
  const [isOnline, setIsOnline] = useState(runner?.isOnline ?? false);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [activeErrand, setActiveErrand] = useState<ActiveErrand | null>(null);
  const flash = useRef(new Animated.Value(0)).current;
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

  // While online with nothing active, poll for new jobs and alert (sound +
  // a brief flash on the status card) the moment one shows up — there's no
  // live push feed for this yet, so a short poll is the pragmatic stand-in.
  useEffect(() => {
    if (!isOnline || activeErrand) {
      knownJobIds.current = null;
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
            Animated.sequence([
              Animated.timing(flash, { toValue: 1, duration: 200, useNativeDriver: false }),
              Animated.timing(flash, { toValue: 0, duration: 600, useNativeDriver: false }),
            ]).start();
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
  }, [isOnline, activeErrand, flash]);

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

  const flashColor = flash.interpolate({ inputRange: [0, 1], outputRange: [COLORS.navy, COLORS.amber] });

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
        <Animated.View style={[styles.statusCard, { backgroundColor: flashColor }]}>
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
          <Text style={styles.statusHint}>
            {isOnline ? "Waiting for nearby errands…" : "Go online to receive dispatch requests"}
          </Text>
        </Animated.View>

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
  statusHint: { color: "#B9C4D0", fontSize: 12.5, marginTop: 10 },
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
