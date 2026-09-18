import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import {
  acceptErrand,
  getMyActiveErrand,
  listAvailableErrands,
  listMyJobHistory,
  type ActiveErrand,
  type AvailableErrand,
} from "../../lib/errands";
import { LoadingDots } from "../../components/LoadingDots";
import { EmptyState } from "../../components/EmptyState";
import { ActiveJobView, TYPE_LABEL_KEY, STATUS_LABEL_KEY } from "../../components/ActiveJobView";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppFont } from "../../lib/useAppFont";

function fee(e: AvailableErrand) {
  const total = Number(e.baseSourcingFeeEtb) + Number(e.distanceFeeEtb);
  return total.toLocaleString();
}

export default function JobsScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<ActiveErrand | null>(null);
  const [available, setAvailable] = useState<AvailableErrand[]>([]);
  const [history, setHistory] = useState<AvailableErrand[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const mine = await getMyActiveErrand();
      setActive(mine);
      if (!mine) {
        const [availableJobs, historyJobs] = await Promise.all([listAvailableErrands(), listMyJobHistory()]);
        setAvailable(availableJobs);
        setHistory(historyJobs);
      }
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("jobs.loadErrorFallback")));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function accept(id: string) {
    setAcceptingId(id);
    setError(null);
    try {
      setActive(await acceptErrand(id));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("jobs.acceptErrorFallback")));
    } finally {
      setAcceptingId(null);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.title, { fontFamily: font("bold") }]}>
          {active ? t("jobs.activeJobTitle") : t("jobs.availableJobsTitle")}
        </Text>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : active ? (
        <ActiveJobView
          errand={active}
          onChange={setActive}
          onError={setError}
          error={error}
          onFinish={() => {
            setActive(null);
            load();
          }}
        />
      ) : (
        <FlatList
          data={available}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: 20 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
          ListEmptyComponent={
            error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : (
              <EmptyState
                icon="briefcase-outline"
                title={t("jobs.emptyTitle")}
                subtitle={t("jobs.emptySubtitle")}
              />
            )
          }
          renderItem={({ item }) => {
            const dropoff = item.stops.find((s) => s.type === "dropoff") ?? item.stops[item.stops.length - 1];
            return (
              <View style={styles.jobCard}>
                <View style={styles.jobCardHeader}>
                  <Text style={[styles.jobType, { fontFamily: font("bold") }]}>
                    {TYPE_LABEL_KEY[item.type] ? t(TYPE_LABEL_KEY[item.type]) : item.type}
                  </Text>
                  <Text style={[styles.jobFee, { fontFamily: font("extrabold") }]}>{fee(item)} ETB</Text>
                </View>
                {item.inputs[0] && (
                  <Text style={styles.jobDescription} numberOfLines={2}>
                    {item.inputs[0].content}
                  </Text>
                )}
                <View style={styles.jobStopRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.slate} />
                  <Text style={styles.jobStopText} numberOfLines={1}>
                    {dropoff?.label ?? t("common.locationNotSet")}
                  </Text>
                </View>
                <Pressable
                  style={[styles.acceptButton, acceptingId === item.id && styles.acceptButtonDisabled]}
                  onPress={() => accept(item.id)}
                  disabled={acceptingId !== null}
                >
                  {acceptingId === item.id ? (
                    <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
                  ) : (
                    <Text style={[styles.acceptButtonText, { fontFamily: font("bold") }]}>{t("jobs.acceptJob")}</Text>
                  )}
                </Pressable>
              </View>
            );
          }}
          ListFooterComponent={
            history.length > 0 ? (
              <View style={styles.historySection}>
                <Text style={[styles.historyTitle, { fontFamily: font("bold") }]}>{t("jobs.historyTitle")}</Text>
                {history.map((item) => {
                  const dropoff = item.stops.find((s) => s.type === "dropoff") ?? item.stops[item.stops.length - 1];
                  return (
                    <Pressable
                      key={item.id}
                      style={styles.historyCard}
                      onPress={() => router.push({ pathname: "/job-detail" as never, params: { id: item.id } })}
                    >
                      <View style={styles.jobCardHeader}>
                        <Text style={[styles.jobType, { fontFamily: font("bold") }]}>
                          {TYPE_LABEL_KEY[item.type] ? t(TYPE_LABEL_KEY[item.type]) : item.type}
                        </Text>
                        <View
                          style={[
                            styles.historyStatusBadge,
                            (item.status === "cancelled" || item.status === "disputed") &&
                              styles.historyStatusBadgeNegative,
                          ]}
                        >
                          <Text
                            style={[
                              styles.historyStatusText,
                              { fontFamily: font("bold") },
                              (item.status === "cancelled" || item.status === "disputed") &&
                                styles.historyStatusTextNegative,
                            ]}
                          >
                            {t(STATUS_LABEL_KEY[item.status])}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.jobStopRow}>
                        <Ionicons name="location-outline" size={14} color={COLORS.slate} />
                        <Text style={styles.jobStopText} numberOfLines={1}>
                          {dropoff?.label ?? t("common.locationNotSet")}
                        </Text>
                      </View>
                      <View style={styles.historyFooterRow}>
                        <Text style={styles.historyDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                        {item.customerRating != null && (
                          <View style={styles.historyRatingRow}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Ionicons
                                key={n}
                                name={n <= item.customerRating! ? "star" : "star-outline"}
                                size={11}
                                color={COLORS.amber}
                              />
                            ))}
                          </View>
                        )}
                        <Text style={[styles.jobFee, { fontFamily: font("extrabold") }]}>{fee(item)} ETB</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null
          }
        />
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
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.bold },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center", padding: 20 },
  list: { padding: 20, paddingTop: 0, gap: 12, flexGrow: 1 },
  jobCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    ...SHADOW.card,
  },
  jobCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  jobType: { color: COLORS.navy, fontSize: 14.5, fontFamily: FONT.bold },
  jobFee: { color: COLORS.amber, fontSize: 15, fontFamily: FONT.extrabold },
  jobDescription: { color: COLORS.slate, fontSize: 12.5, marginBottom: 10 },
  jobStopRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 14 },
  jobStopText: { flex: 1, color: COLORS.slate, fontSize: 12 },
  acceptButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    alignItems: "center",
  },
  acceptButtonDisabled: { opacity: 0.5 },
  acceptButtonText: { color: COLORS.white, fontSize: 13.5, fontFamily: FONT.bold },
  historySection: { marginTop: 8, gap: 12 },
  historyTitle: {
    color: COLORS.slate,
    fontSize: 11,
    fontFamily: FONT.bold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  historyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    opacity: 0.85,
    ...SHADOW.card,
  },
  historyStatusBadge: {
    backgroundColor: "rgba(22,163,74,0.12)",
    borderRadius: RADIUS.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  historyStatusText: { color: COLORS.green, fontSize: 10.5 },
  historyStatusBadgeNegative: { backgroundColor: "rgba(220,38,38,0.1)" },
  historyStatusTextNegative: { color: COLORS.red },
  historyFooterRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  historyDate: { color: COLORS.muted, fontSize: 11 },
  historyRatingRow: { flexDirection: "row", gap: 1 },
});
