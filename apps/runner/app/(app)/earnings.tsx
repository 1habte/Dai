import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { getMyTodayStats, type RunnerTodayStats } from "../../lib/runners";
import { LoadingDots } from "../../components/LoadingDots";
import { useAppFont } from "../../lib/useAppFont";

function formatHours(hours: number) {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${h}h ${m}m`;
}

export default function EarningsScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<RunnerTodayStats | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      getMyTodayStats()
        .then(setStats)
        .catch(() => setStats(null))
        .finally(() => setLoading(false));
    }, []),
  );

  const perHour = stats && stats.onlineHours > 0 ? stats.earningsEtb / stats.onlineHours : 0;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("profile.earnings")}</Text>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : (
        <View style={styles.body}>
          <Text style={[styles.dayLabel, { fontFamily: font("semibold") }]}>{t("earnings.today")}</Text>
          <Text style={styles.totalValue}>{stats ? Math.round(stats.earningsEtb).toLocaleString() : 0} ETB</Text>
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
              <Text style={styles.statValue}>{formatHours(stats?.onlineHours ?? 0)}</Text>
              <Text style={[styles.statLabel, { fontFamily: font("semibold") }]}>{t("earnings.onlineToday")}</Text>
            </View>
          </View>

          <View style={styles.breakdownCard}>
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { fontFamily: font("semibold") }]}>
                {t("earnings.deliveriesCompleted")}
              </Text>
              <Text style={styles.breakdownValue}>{stats?.deliveries ?? 0}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { fontFamily: font("semibold") }]}>{t("earnings.earningsToday")}</Text>
              <Text style={styles.breakdownValue}>{Math.round(stats?.earningsEtb ?? 0).toLocaleString()} ETB</Text>
            </View>
          </View>
        </View>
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
  breakdownRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 14 },
  breakdownLabel: { color: COLORS.slate, fontSize: 13.5, fontFamily: FONT.semibold },
  breakdownValue: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.extrabold },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 14 },
});
