import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav } from "../../components/BottomNav";
import { LoadingDots } from "../../components/LoadingDots";
import { ErrandSummary, ErrandStatus, listMyErrands } from "../../lib/errands";
import { friendlyErrorMessage } from "../../lib/errorMessage";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
  green: "#16A34A",
  red: "#DC2626",
};

const STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  escrow_held: "Payment Held",
  runner_assigned: "Envoy Assigned",
  sourcing: "Sourcing",
  awaiting_customer_approval: "Awaiting Approval",
  purchased: "Purchased",
  en_route: "On The Way",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

// Same three-way grouping the tracking screen uses for its status pill —
// keeps "what state is this order in" reading consistently across the app.
function statusColor(status: ErrandStatus): string {
  if (status === "cancelled" || status === "disputed") return COLORS.red;
  if (status === "delivered" || status === "completed") return COLORS.green;
  return COLORS.amber;
}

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

const TYPE_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  custom_procurement: "basket-outline",
  forgotten_essentials: "key-outline",
  parcel_transport: "cube-outline",
  document_service: "document-text-outline",
  queue_holding: "time-outline",
  service_dropoff: "sparkles-outline",
  multi_stop: "git-branch-outline",
  business_order: "storefront-outline",
};

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const [errands, setErrands] = useState<ErrandSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await listMyErrands();
      setErrands(data);
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not load your orders"));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 20 + insets.top }]}>
        <Text style={styles.headerTitle}>Orders</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : errands.length === 0 ? (
        <View style={styles.centered}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="receipt-outline" size={30} color={COLORS.amber} />
          </View>
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.empty}>Everything you request shows up here.</Text>
          <Pressable style={styles.emptyButton} onPress={() => router.replace("/")}>
            <Text style={styles.emptyButtonText}>Make a Request</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={errands}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push({ pathname: "/errand/[id]", params: { id: item.id } })}
            >
              <View style={styles.cardIconWrap}>
                <Ionicons name={TYPE_ICONS[item.type] ?? "cube-outline"} size={20} color={COLORS.navy} />
              </View>
              <View style={styles.cardTextCol}>
                <Text style={styles.cardTitle}>{TYPE_LABELS[item.type] ?? item.type}</Text>
                <Text style={styles.cardMeta}>{new Date(item.createdAt).toLocaleDateString()}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: statusColor(item.status) }]}>
                <Text style={styles.statusBadgeText}>{STATUS_LABELS[item.status] ?? item.status}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
            </Pressable>
          )}
        />
      )}

      <BottomNav active="orders" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 18, fontWeight: "800" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  error: { color: COLORS.red, fontSize: 13, textAlign: "center" },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "rgba(254,86,1,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: { color: COLORS.navy, fontSize: 16, fontWeight: "800", marginBottom: 4 },
  empty: { color: COLORS.slate, fontSize: 13, textAlign: "center", marginBottom: 20 },
  emptyButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 28,
  },
  emptyButtonText: { color: COLORS.white, fontSize: 13.5, fontWeight: "700" },
  list: { padding: 20, gap: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
    shadowColor: "#0B1B2B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardTextCol: { flex: 1 },
  cardTitle: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  cardMeta: { color: "#9AA6B2", fontSize: 11, marginTop: 3 },
  statusBadge: {
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 10,
    flexShrink: 0,
  },
  statusBadgeText: { color: COLORS.white, fontSize: 10.5, fontWeight: "700" },
});
