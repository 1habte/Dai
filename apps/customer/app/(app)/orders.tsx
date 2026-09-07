import { COLORS, RADIUS, SHADOW, FONT } from "../../lib/theme";
import { useCallback, useState } from "react";
import { Animated, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { BottomNav } from "../../components/BottomNav";
import { TabHeader } from "../../components/TabHeader";
import { EmptyState } from "../../components/EmptyState";
import { LoadingDots } from "../../components/LoadingDots";
import { ConfirmModal } from "../../components/ConfirmModal";
import { useFadeIn } from "../../hooks/useFadeIn";
import { ErrandSummary, ErrandStatus, listMyErrands, removeErrand } from "../../lib/errands";
import { friendlyErrorMessage } from "../../lib/errorMessage";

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
  const [errands, setErrands] = useState<ErrandSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const listAnim = useFadeIn(80);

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

  async function confirmRemove() {
    if (!confirmRemoveId) return;
    setRemovingId(confirmRemoveId);
    try {
      await removeErrand(confirmRemoveId);
      setErrands((prev) => prev.filter((e) => e.id !== confirmRemoveId));
    } catch {
      // Leave the card in place — the user can just try again.
    } finally {
      setRemovingId(null);
      setConfirmRemoveId(null);
    }
  }

  return (
    <View style={styles.container}>
      <TabHeader title="Orders" />

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : errands.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No orders yet"
          subtitle="Everything you request shows up here."
          ctaLabel="Make a Request"
          onPressCta={() => router.replace("/")}
        />
      ) : (
        <Animated.View style={[{ flex: 1 }, listAnim]}>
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
                {item.status === "cancelled" ? (
                  removingId === item.id ? (
                    <View style={styles.removeBtn}>
                      <LoadingDots size={5} />
                    </View>
                  ) : (
                    <Pressable
                      style={styles.removeBtn}
                      hitSlop={8}
                      onPress={(e) => {
                        e.stopPropagation();
                        setConfirmRemoveId(item.id);
                      }}
                    >
                      <Ionicons name="trash-outline" size={17} color={COLORS.muted} />
                    </Pressable>
                  )
                ) : (
                  <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
                )}
              </Pressable>
            )}
          />
        </Animated.View>
      )}

      <BottomNav active="orders" />

      <ConfirmModal
        visible={confirmRemoveId !== null}
        icon="trash-outline"
        title="Remove this order?"
        message="This only removes it from your list — it won't affect anything else."
        confirmLabel="Remove"
        danger
        onConfirm={confirmRemove}
        onCancel={() => setConfirmRemoveId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  error: { color: COLORS.red, fontSize: 13, textAlign: "center" },
  list: { padding: 20, gap: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    ...SHADOW.card,
  },
  cardIconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardTextCol: { flex: 1 },
  cardTitle: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.bold },
  cardMeta: { color: COLORS.muted, fontSize: 11, marginTop: 3, fontFamily: FONT.regular },
  statusBadge: {
    borderRadius: RADIUS.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
    flexShrink: 0,
  },
  statusBadgeText: { color: COLORS.white, fontSize: 10.5, fontFamily: FONT.bold },
  removeBtn: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
