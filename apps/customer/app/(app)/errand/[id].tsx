import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ErrandDetail, getErrand } from "../../../lib/errands";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

const STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  escrow_held: "Payment Held",
  runner_assigned: "Envoy Assigned",
  sourcing: "Sourcing",
  awaiting_customer_approval: "Awaiting Your Approval",
  purchased: "Purchased",
  en_route: "On The Way",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

const TYPE_LABELS: Record<string, string> = {
  custom_procurement: "Find & Buy",
  forgotten_essentials: "Forgotten Item",
  parcel_transport: "Parcel",
  document_service: "Print / Copy",
  queue_holding: "Queue Holding",
  service_dropoff: "Service Drop-off",
  multi_stop: "Multi-Stop",
};

export default function ErrandDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [errand, setErrand] = useState<ErrandDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await getErrand(id);
      setErrand(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this errand");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const dropoff = errand?.stops.find((s) => s.type === "dropoff") ?? errand?.stops[0];
  const total = errand
    ? (errand.maxBudgetEtb ?? 0) + errand.baseSourcingFeeEtb + errand.distanceFeeEtb
    : 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={styles.headerTitle}>Order Details</Text>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.navy} />
        </View>
      ) : error || !errand ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error ?? "Errand not found"}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
        >
          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>
              {STATUS_LABELS[errand.status] ?? errand.status}
            </Text>
          </View>

          <Text style={styles.title}>{TYPE_LABELS[errand.type] ?? errand.type}</Text>
          {errand.inputs[0] && <Text style={styles.description}>{errand.inputs[0].content}</Text>}

          <View style={styles.card}>
            <Text style={styles.cardLabel}>Drop-off</Text>
            <Text style={styles.cardValue}>{dropoff?.label ?? "—"}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.cardLabel}>Estimated item cost</Text>
              <Text style={styles.cardValue}>{errand.maxBudgetEtb ?? 0} ETB</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.cardLabel}>Base sourcing fee</Text>
              <Text style={styles.cardValue}>{errand.baseSourcingFeeEtb} ETB</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.cardLabel}>Distance fee</Text>
              <Text style={styles.cardValue}>{errand.distanceFeeEtb} ETB</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{total} ETB</Text>
            </View>
          </View>

          {errand.receipt && (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Receipt</Text>
              <Text style={styles.cardValue}>{errand.receipt.declaredAmountEtb} ETB</Text>
              <Text style={styles.receiptStatus}>
                {errand.receipt.approvedByCustomer ? "Approved" : "Awaiting your approval"}
              </Text>
            </View>
          )}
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
    paddingVertical: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 16, fontWeight: "700" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  error: { color: "#DC2626", fontSize: 13 },
  scroll: { padding: 20, paddingBottom: 32 },
  statusBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FDF1E0",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  statusBadgeText: { color: COLORS.amber, fontSize: 11, fontWeight: "700" },
  title: { color: COLORS.navy, fontSize: 18, fontWeight: "800", marginBottom: 4 },
  description: { color: COLORS.slate, fontSize: 13, marginBottom: 20, lineHeight: 18 },
  card: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  cardLabel: { color: COLORS.slate, fontSize: 12, marginBottom: 4 },
  cardValue: { color: COLORS.navy, fontSize: 13, fontWeight: "600" },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  divider: { height: 1, backgroundColor: COLORS.border, marginBottom: 10 },
  totalLabel: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  totalValue: { color: COLORS.amber, fontSize: 15, fontWeight: "800" },
  receiptStatus: { color: COLORS.amber, fontSize: 11, fontWeight: "700", marginTop: 6 },
});
