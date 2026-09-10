import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import {
  acceptErrand,
  getMyActiveErrand,
  listAvailableErrands,
  type ActiveErrand,
  type AvailableErrand,
} from "../../lib/errands";
import { LoadingDots } from "../../components/LoadingDots";
import { EmptyState } from "../../components/EmptyState";
import { ActiveJobView, TYPE_LABELS } from "../../components/ActiveJobView";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function fee(e: AvailableErrand) {
  const total = Number(e.baseSourcingFeeEtb) + Number(e.distanceFeeEtb);
  return total.toLocaleString();
}

export default function JobsScreen() {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<ActiveErrand | null>(null);
  const [available, setAvailable] = useState<AvailableErrand[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const mine = await getMyActiveErrand();
      setActive(mine);
      if (!mine) setAvailable(await listAvailableErrands());
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not load jobs"));
    } finally {
      setLoading(false);
    }
  }, []);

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
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not accept this job"));
    } finally {
      setAcceptingId(null);
    }
  }

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView style={styles.flexOne} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={styles.title}>{active ? "Active Job" : "Available Jobs"}</Text>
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
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
          ListEmptyComponent={
            error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : (
              <EmptyState
                icon="briefcase-outline"
                title="No jobs right now"
                subtitle="New requests will show up here as customers place them."
              />
            )
          }
          renderItem={({ item }) => {
            const dropoff = item.stops.find((s) => s.type === "dropoff") ?? item.stops[item.stops.length - 1];
            return (
              <View style={styles.jobCard}>
                <View style={styles.jobCardHeader}>
                  <Text style={styles.jobType}>{TYPE_LABELS[item.type] ?? item.type}</Text>
                  <Text style={styles.jobFee}>{fee(item)} ETB</Text>
                </View>
                {item.inputs[0] && (
                  <Text style={styles.jobDescription} numberOfLines={2}>
                    {item.inputs[0].content}
                  </Text>
                )}
                <View style={styles.jobStopRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.slate} />
                  <Text style={styles.jobStopText} numberOfLines={1}>
                    {dropoff?.label ?? "Location not set"}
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
                    <Text style={styles.acceptButtonText}>Accept Job</Text>
                  )}
                </Pressable>
              </View>
            );
          }}
        />
      )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flexOne: { flex: 1 },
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
});
