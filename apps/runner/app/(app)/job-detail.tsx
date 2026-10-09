import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useState } from "react";
import { Image, Linking, ScrollView, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { getErrand, type ActiveErrand } from "../../lib/errands";
import { TYPE_LABEL_KEY, STATUS_LABEL_KEY } from "../../components/ActiveJobView";
import { LoadingDots } from "../../components/LoadingDots";
import { VoiceNotePlayer } from "../../components/VoiceNotePlayer";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

function fee(errand: ActiveErrand) {
  return (Number(errand.baseSourcingFeeEtb) + Number(errand.distanceFeeEtb)).toLocaleString();
}

// The customer can describe what they need by typing, recording a voice
// note, or both — inputs[0] used to just be rendered as text, which showed
// a raw storage URL whenever it was actually a voice note.
function textInput(errand: ActiveErrand) {
  return errand.inputs.find((i) => i.kind === "text")?.content ?? null;
}
function voiceInput(errand: ActiveErrand) {
  return errand.inputs.find((i) => i.kind === "voice_note")?.content ?? null;
}

export default function JobDetailScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [errand, setErrand] = useState<ActiveErrand | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setLoading(true);
      getErrand(id)
        .then((data) => {
          if (!cancelled) setErrand(data);
        })
        .catch((err) => {
          if (!cancelled) setError(friendlyErrorMessage(err instanceof Error ? err.message : t("jobDetail.loadErrorFallback")));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }, [id, t]),
  );

  async function onRefresh() {
    setRefreshing(true);
    try {
      setError(null);
      setErrand(await getErrand(id));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("jobDetail.loadErrorFallback")));
    } finally {
      setRefreshing(false);
    }
  }

  const sortedStops = errand ? [...errand.stops].sort((a, b) => a.order - b.order) : [];

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("jobDetail.title")}</Text>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : error || !errand ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error ?? t("jobDetail.notFound")}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: 32 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={[styles.jobType, { fontFamily: font("bold") }]}>
                {TYPE_LABEL_KEY[errand.type] ? t(TYPE_LABEL_KEY[errand.type]) : errand.type}
              </Text>
              <View style={styles.statusBadge}>
                <Text style={[styles.statusBadgeText, { fontFamily: font("bold") }]}>
                  {t(STATUS_LABEL_KEY[errand.status])}
                </Text>
              </View>
            </View>
            {voiceInput(errand) && <VoiceNotePlayer uri={voiceInput(errand)!} />}
            {textInput(errand) && <Text style={styles.jobDescription}>{textInput(errand)}</Text>}
            {errand.maxBudgetEtb && (
              <View style={styles.budgetNoteCard}>
                <Text style={[styles.budgetNoteLabel, { fontFamily: font("bold") }]}>
                  {t("activeJob.budgetNote")}
                </Text>
                <Text style={styles.budgetNoteText}>{errand.maxBudgetEtb}</Text>
              </View>
            )}
            <Text style={styles.jobDate}>{new Date(errand.createdAt).toLocaleString()}</Text>
          </View>

          <View style={styles.card}>
            <Text style={[styles.cardLabel, { fontFamily: font("semibold") }]}>{t("activeJob.customer")}</Text>
            <View style={styles.customerRow}>
              {errand.customer.photoUrl ? (
                <Image source={{ uri: errand.customer.photoUrl }} style={styles.customerAvatar} />
              ) : (
                <View style={styles.customerAvatarFallback}>
                  <Text style={styles.customerAvatarInitial}>
                    {(errand.customer.fullName ?? errand.customer.phone)[0]?.toUpperCase() ?? "C"}
                  </Text>
                </View>
              )}
              <View style={styles.customerTextCol}>
                <Text style={[styles.customerName, { fontFamily: font("bold") }]} numberOfLines={1}>
                  {errand.customer.fullName ?? errand.customer.phone}
                </Text>
                <Text style={styles.customerPhone}>{errand.customer.phone}</Text>
              </View>
              <View style={styles.contactButtons}>
                <Pressable
                  style={styles.chatButton}
                  onPress={() => router.push({ pathname: "/chat" as never, params: { id: errand.id } })}
                >
                  <Ionicons name="chatbubble" size={15} color={COLORS.navy} />
                </Pressable>
                <Pressable
                  style={styles.callButton}
                  onPress={() => Linking.openURL(`tel:${errand.customer.phone}`)}
                >
                  <Ionicons name="call" size={15} color={COLORS.white} />
                </Pressable>
              </View>
            </View>
          </View>

          <Text style={[styles.sectionLabel, { fontFamily: font("bold") }]}>{t("activeJob.stops")}</Text>
          {sortedStops.map((stop) => (
            <View key={stop.id} style={styles.stopCard}>
              <View
                style={[styles.stopBadge, { backgroundColor: stop.type === "dropoff" ? COLORS.amber : COLORS.navy }]}
              >
                <Ionicons
                  name={stop.completedAt ? "checkmark" : "close"}
                  size={13}
                  color={COLORS.white}
                />
              </View>
              <View style={styles.stopTextCol}>
                <Text style={[styles.stopKindLabel, { fontFamily: font("extrabold") }]}>
                  {stop.type === "pickup"
                    ? t("activeJob.pickup")
                    : stop.type === "dropoff"
                      ? t("activeJob.dropoff")
                      : t("activeJob.serviceLocation")}
                </Text>
                <Text style={[styles.stopLabel, { fontFamily: font("semibold") }]} numberOfLines={2}>
                  {stop.label ?? t("activeJob.location")}
                </Text>
                <Text style={styles.stopTime}>
                  {stop.completedAt
                    ? new Date(stop.completedAt).toLocaleString()
                    : t("jobDetail.stopNotCompleted")}
                </Text>
              </View>
            </View>
          ))}

          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={[styles.cardLabel, { fontFamily: font("semibold") }]}>{t("jobDetail.baseFee")}</Text>
              <Text style={styles.rowValue}>{errand.baseSourcingFeeEtb} ETB</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.cardLabel, { fontFamily: font("semibold") }]}>{t("jobDetail.distanceFee")}</Text>
              <Text style={styles.rowValue}>{errand.distanceFeeEtb} ETB</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Text style={[styles.totalLabel, { fontFamily: font("extrabold") }]}>{t("jobDetail.total")}</Text>
              <Text style={[styles.totalValue, { fontFamily: font("extrabold") }]}>{fee(errand)} ETB</Text>
            </View>
          </View>

          {errand.receipt && (
            <View style={styles.card}>
              <Text style={[styles.cardLabel, { fontFamily: font("semibold") }]}>{t("jobDetail.receipt")}</Text>
              <Text style={styles.rowValue}>{errand.receipt.declaredAmountEtb} ETB</Text>
              <Text style={styles.receiptStatus}>
                {errand.receipt.approvedByCustomer ? t("jobDetail.approved") : t("jobDetail.awaitingApproval")}
              </Text>
            </View>
          )}

          {/* Per-job ratings aren't shown to the runner, only the running
              average on Profile — a single bad rating shouldn't be something
              a runner can dwell on or dispute job-by-job. */}
        </ScrollView>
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
  headerTitle: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center", padding: 20 },
  body: { padding: 20 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 14,
    ...SHADOW.card,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  jobType: { color: COLORS.navy, fontSize: 14.5, fontFamily: FONT.bold },
  jobDescription: { color: COLORS.slate, fontSize: 12.5, marginBottom: 8 },
  budgetNoteCard: {
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADIUS.md,
    padding: 10,
    marginBottom: 8,
  },
  budgetNoteLabel: { color: COLORS.navy, fontSize: 10.5, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 3 },
  budgetNoteText: { color: COLORS.navy, fontSize: 12.5, lineHeight: 17 },
  jobDate: { color: COLORS.muted, fontSize: 11 },
  statusBadge: { backgroundColor: "rgba(22,163,74,0.12)", borderRadius: RADIUS.pill, paddingVertical: 4, paddingHorizontal: 10 },
  statusBadgeText: { color: COLORS.green, fontSize: 10.5 },
  cardLabel: { color: COLORS.slate, fontSize: 12, marginBottom: 8 },
  customerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  customerAvatar: { width: 44, height: 44, borderRadius: 22 },
  customerAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  customerAvatarInitial: { color: COLORS.amber, fontSize: 16, fontFamily: FONT.extrabold },
  customerTextCol: { flex: 1, minWidth: 0 },
  customerName: { color: COLORS.navy, fontSize: 14.5 },
  customerPhone: { color: COLORS.slate, fontSize: 12, marginTop: 2 },
  contactButtons: { flexDirection: "row", gap: 8, flexShrink: 0 },
  chatButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  callButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionLabel: {
    color: COLORS.slate,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  stopCard: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 10,
    ...SHADOW.card,
  },
  stopBadge: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  stopTextCol: { flex: 1 },
  stopKindLabel: {
    color: COLORS.amber,
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  stopLabel: { color: COLORS.navy, fontSize: 13.5 },
  stopTime: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  rowValue: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.semibold },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 4 },
  totalLabel: { color: COLORS.navy, fontSize: 14 },
  totalValue: { color: COLORS.amber, fontSize: 16 },
  receiptStatus: { color: COLORS.slate, fontSize: 12, marginTop: 4 },
});
