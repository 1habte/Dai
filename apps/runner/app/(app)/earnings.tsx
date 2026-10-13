import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import {
  getMyEarningsReport,
  getMyTodayStats,
  getPendingPayouts,
  retryPayouts,
  type PendingPayouts,
  type RunnerEarningsDay,
  type RunnerEarningsReport,
  type RunnerTodayStats,
} from "../../lib/runners";
import { LoadingDots } from "../../components/LoadingDots";
import { EmptyState } from "../../components/EmptyState";
import { useAppFont } from "../../lib/useAppFont";
import { readCache, writeCache } from "../../lib/cache";

type RangeKey = "today" | "7d" | "30d" | "6m" | "all";

function cacheKeyForRange(range: RangeKey) {
  return `earnings_${range}`;
}

const RANGES: { key: RangeKey; labelKey: string }[] = [
  { key: "today", labelKey: "earnings.rangeToday" },
  { key: "7d", labelKey: "earnings.range7d" },
  { key: "30d", labelKey: "earnings.range30d" },
  { key: "6m", labelKey: "earnings.range6m" },
  { key: "all", labelKey: "earnings.rangeAll" },
];

// A fixed, far-past floor rather than an actual "since account creation"
// lookup — simplest way to express "everything" as a concrete date range
// the same report endpoint can serve.
const ALL_TIME_START = new Date("2020-01-01T00:00:00.000Z");

function rangeStart(key: RangeKey): Date {
  const now = new Date();
  switch (key) {
    case "7d":
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case "30d":
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case "6m": {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 6);
      return d;
    }
    case "all":
      return ALL_TIME_START;
    default:
      return now;
  }
}

function formatHours(hours: number) {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${m}m`;
}

export default function EarningsScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<RangeKey>("today");
  const [todayStats, setTodayStats] = useState<RunnerTodayStats | null>(null);
  const [report, setReport] = useState<RunnerEarningsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pending, setPending] = useState<PendingPayouts | null>(null);
  const [retrying, setRetrying] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getPendingPayouts()
        .then(setPending)
        .catch(() => setPending(null));
    }, []),
  );

  async function onRetryPayouts() {
    setRetrying(true);
    try {
      await retryPayouts();
      setPending(await getPendingPayouts());
    } catch {
      // A failed retry attempt just leaves the banner as-is — the runner
      // can try again, same as any other network hiccup elsewhere.
    } finally {
      setRetrying(false);
    }
  }

  // Shows last-known data for whichever range is selected instantly on
  // mount/range-switch instead of a blank spinner — load() below still runs
  // right after and silently replaces it (and refreshes the cache) once the
  // real fetch resolves.
  useEffect(() => {
    let cancelled = false;
    readCache<RunnerTodayStats | RunnerEarningsReport>(cacheKeyForRange(range)).then((cached) => {
      if (cancelled || !cached) return;
      if (range === "today") setTodayStats(cached as RunnerTodayStats);
      else setReport(cached as RunnerEarningsReport);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [range]);

  // `silent` skips the full-screen spinner — used for pull-to-refresh, where
  // the content (and the pull indicator itself) should stay visible instead
  // of being replaced by the loading view.
  const load = useCallback(
    (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      const promise =
        range === "today"
          ? getMyTodayStats()
              .then((data) => {
                setTodayStats(data);
                writeCache(cacheKeyForRange(range), data);
              })
              .catch(() => setTodayStats(null))
          : getMyEarningsReport(rangeStart(range), new Date())
              .then((data) => {
                setReport(data);
                writeCache(cacheKeyForRange(range), data);
              })
              .catch(() => setReport(null));
      return promise.finally(() => {
        if (!opts?.silent) setLoading(false);
      });
    },
    [range],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([load({ silent: true }), getPendingPayouts().then(setPending).catch(() => {})]);
    setRefreshing(false);
  }

  const perHour = todayStats && todayStats.onlineHours > 0 ? todayStats.earningsEtb / todayStats.onlineHours : 0;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("profile.earnings")}</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.rangeRow}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={RANGES}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.rangeList}
          renderItem={({ item }) => (
            <Pressable
              style={[styles.rangeChip, range === item.key && styles.rangeChipActive]}
              onPress={() => setRange(item.key)}
            >
              <Text
                style={[
                  styles.rangeChipText,
                  { fontFamily: font(range === item.key ? "bold" : "semibold") },
                  range === item.key && styles.rangeChipTextActive,
                ]}
              >
                {t(item.labelKey)}
              </Text>
            </Pressable>
          )}
        />
      </View>

      {pending && pending.count > 0 && (
        <View style={styles.pendingBanner}>
          <Ionicons name="alert-circle" size={18} color={COLORS.amber} />
          <View style={styles.pendingTextCol}>
            <Text style={[styles.pendingTitle, { fontFamily: font("bold") }]}>
              {t("earnings.pendingPayoutTitle", { amount: Math.round(pending.amountEtb).toLocaleString() })}
            </Text>
            <Text style={styles.pendingSubtitle}>{t("earnings.pendingPayoutSubtitle")}</Text>
          </View>
          <Pressable style={styles.pendingRetryButton} onPress={onRetryPayouts} disabled={retrying}>
            {retrying ? (
              <LoadingDots size={5} colors={[COLORS.white, COLORS.white, COLORS.white]} />
            ) : (
              <Text style={[styles.pendingRetryText, { fontFamily: font("bold") }]}>{t("earnings.retryPayout")}</Text>
            )}
          </Pressable>
        </View>
      )}

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : range === "today" ? (
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: 20 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <Text style={[styles.dayLabel, { fontFamily: font("semibold") }]}>{t("earnings.today")}</Text>
          <Text style={styles.totalValue}>{todayStats ? Math.round(todayStats.earningsEtb).toLocaleString() : 0} ETB</Text>
          <Text style={[styles.totalLabel, { fontFamily: font("semibold") }]}>{t("earnings.totalEarnings")}</Text>

          <View style={styles.statRow}>
            <View style={styles.statCard}>
              <View style={styles.statIconWrap}>
                <Ionicons name="trending-up" size={16} color={COLORS.amber} />
              </View>
              <Text style={styles.statValue}>{Math.round(perHour).toLocaleString()} ETB</Text>
              <Text style={[styles.statLabel, { fontFamily: font("semibold") }]}>{t("earnings.perHour")}</Text>
            </View>
            <View style={styles.statCard}>
              <View style={styles.statIconWrap}>
                <Ionicons name="time-outline" size={16} color={COLORS.amber} />
              </View>
              <Text style={styles.statValue}>{formatHours(todayStats?.onlineHours ?? 0)}</Text>
              <Text style={[styles.statLabel, { fontFamily: font("semibold") }]}>{t("earnings.onlineToday")}</Text>
            </View>
          </View>

          <View style={styles.breakdownCard}>
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { fontFamily: font("semibold") }]}>
                {t("earnings.deliveriesCompleted")}
              </Text>
              <Text style={styles.breakdownValue}>{todayStats?.deliveries ?? 0}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { fontFamily: font("semibold") }]}>{t("earnings.earningsToday")}</Text>
              <Text style={styles.breakdownValue}>{Math.round(todayStats?.earningsEtb ?? 0).toLocaleString()} ETB</Text>
            </View>
          </View>
        </ScrollView>
      ) : (
        <FlatList
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          data={report?.byDay.slice().reverse() ?? []}
          keyExtractor={(item) => item.date}
          contentContainerStyle={[styles.body, { paddingBottom: 20 + insets.bottom }]}
          ListHeaderComponent={
            <>
              <Text style={styles.totalValue}>{Math.round(report?.totalEarningsEtb ?? 0).toLocaleString()} ETB</Text>
              <Text style={[styles.totalLabel, { fontFamily: font("semibold") }]}>{t("earnings.totalEarnings")}</Text>
              <View style={[styles.breakdownCard, styles.summaryCard]}>
                <View style={styles.breakdownRow}>
                  <Text style={[styles.breakdownLabel, { fontFamily: font("semibold") }]}>
                    {t("earnings.deliveriesCompleted")}
                  </Text>
                  <Text style={styles.breakdownValue}>{report?.deliveries ?? 0}</Text>
                </View>
              </View>
              {(report?.byDay.length ?? 0) > 0 && (
                <Text style={[styles.dailyLabel, { fontFamily: font("bold") }]}>{t("earnings.dailyBreakdown")}</Text>
              )}
            </>
          }
          ListEmptyComponent={
            <EmptyState
              icon="cash-outline"
              title={t("earnings.emptyTitle")}
              subtitle={t("earnings.emptySubtitle")}
            />
          }
          renderItem={({ item }: { item: RunnerEarningsDay }) => (
            <View style={styles.dayRow}>
              <Text style={[styles.dayRowDate, { fontFamily: font("semibold") }]}>
                {new Date(item.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </Text>
              <Text style={styles.dayRowDeliveries}>
                {t("earnings.deliveriesCount", { count: item.deliveries })}
              </Text>
              <Text style={[styles.dayRowValue, { fontFamily: font("extrabold") }]}>
                {Math.round(item.earningsEtb).toLocaleString()} ETB
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold },
  rangeRow: { backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rangeList: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  pendingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.amberSoft,
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: RADIUS.lg,
    padding: 14,
  },
  pendingTextCol: { flex: 1 },
  pendingTitle: { color: COLORS.navy, fontSize: 13 },
  pendingSubtitle: { color: COLORS.slate, fontSize: 11.5, marginTop: 2 },
  pendingRetryButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.pill,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  pendingRetryText: { color: COLORS.white, fontSize: 12 },
  rangeChip: {
    borderRadius: RADIUS.pill,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rangeChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  rangeChipText: { color: COLORS.slate, fontSize: 12.5 },
  rangeChipTextActive: { color: COLORS.white },
  body: { padding: 20 },
  dayLabel: { color: COLORS.slate, fontSize: 12.5, fontFamily: FONT.semibold, marginBottom: 6 },
  totalValue: { color: COLORS.navy, fontSize: 36, fontFamily: FONT.extrabold },
  totalLabel: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold, marginBottom: 20 },
  statRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.cream,
    borderRadius: RADIUS.lg,
    padding: 16,
    alignItems: "center",
    ...SHADOW.heavy,
  },
  statIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  statValue: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold },
  statLabel: { color: COLORS.slate, fontSize: 11, fontFamily: FONT.semibold, marginTop: 4 },
  breakdownCard: {
    backgroundColor: COLORS.cream,
    borderRadius: RADIUS.lg,
    padding: 4,
    ...SHADOW.heavy,
  },
  summaryCard: { marginBottom: 20 },
  breakdownRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14 },
  breakdownLabel: { color: COLORS.slate, fontSize: 13.5, fontFamily: FONT.semibold },
  breakdownValue: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.extrabold },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 14 },
  dailyLabel: {
    color: COLORS.slate,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    ...SHADOW.card,
  },
  dayRowDate: { color: COLORS.navy, fontSize: 13, width: 64 },
  dayRowDeliveries: { flex: 1, color: COLORS.slate, fontSize: 11.5 },
  dayRowValue: { color: COLORS.amber, fontSize: 13.5 },
});
