import { useCallback, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ErrandDetail, ErrandStatus, getErrand } from "../../../../lib/errands";
import { LoadingDots } from "../../../../components/LoadingDots";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
  green: "#16A34A",
};

const SUPPORT_EMAIL = "support@qcuts.app";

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
  business_order: "Shop Order",
};

const MAIN_STEPS: { status: ErrandStatus; label: string }[] = [
  { status: "requested", label: "Request Received" },
  { status: "runner_assigned", label: "Envoy Assigned" },
  { status: "sourcing", label: "Sourcing Your Item" },
  { status: "purchased", label: "Item Purchased" },
  { status: "en_route", label: "On The Way" },
  { status: "delivered", label: "Delivered" },
];

// Maps every backend status onto the nearest step index above, so statuses
// that aren't their own visible step (e.g. escrow_held) still light up the
// stepper sensibly without inventing a step that doesn't exist in the UI.
const STATUS_ORDINAL: Record<ErrandStatus, number> = {
  requested: 0,
  escrow_held: 0,
  runner_assigned: 1,
  sourcing: 2,
  awaiting_customer_approval: 3,
  purchased: 3,
  en_route: 4,
  delivered: 5,
  completed: 5,
  cancelled: -1,
  disputed: -1,
};

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function ErrandTrackingScreen() {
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
  const itemsCost = errand?.business
    ? errand.orderItems.reduce((sum, item) => sum + item.quantity * item.unitPriceEtb, 0)
    : (errand?.maxBudgetEtb ?? 0);
  const total = errand ? itemsCost + errand.baseSourcingFeeEtb + errand.distanceFeeEtb : 0;
  const ordinal = errand ? STATUS_ORDINAL[errand.status] : -1;
  const isTerminalIssue = errand?.status === "cancelled" || errand?.status === "disputed";

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={styles.headerTitle}>Order Tracking</Text>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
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
            <Text style={styles.statusBadgeText}>{STATUS_LABELS[errand.status] ?? errand.status}</Text>
          </View>

          <Text style={styles.title}>{TYPE_LABELS[errand.type] ?? errand.type}</Text>
          {errand.inputs[0] && <Text style={styles.description}>{errand.inputs[0].content}</Text>}

          {errand.business && (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Ordered from {errand.business.name}</Text>
              {errand.orderItems.map((item) => (
                <View key={item.id} style={styles.row}>
                  <Text style={styles.cardValue}>
                    {item.quantity} × {item.product.name}
                  </Text>
                  <Text style={styles.cardValue}>{item.quantity * item.unitPriceEtb} ETB</Text>
                </View>
              ))}
            </View>
          )}

          {isTerminalIssue ? (
            <View style={[styles.card, styles.issueCard]}>
              <Ionicons
                name={errand.status === "cancelled" ? "close-circle-outline" : "alert-circle-outline"}
                size={20}
                color="#DC2626"
              />
              <Text style={styles.issueText}>
                {errand.status === "cancelled"
                  ? "This request was cancelled."
                  : "This request is under dispute. Our support team is reviewing it."}
              </Text>
            </View>
          ) : (
            <View style={styles.card}>
              {MAIN_STEPS.map((step, i) => {
                const event = errand.statusEvents.find((e) => e.status === step.status);
                const reached = ordinal >= i;
                const isLast = i === MAIN_STEPS.length - 1;
                return (
                  <View key={step.status} style={styles.stepRow}>
                    <View style={styles.stepIndicatorCol}>
                      <View style={[styles.stepDot, reached && styles.stepDotReached]}>
                        {reached && <Ionicons name="checkmark" size={12} color={COLORS.white} />}
                      </View>
                      {!isLast && <View style={[styles.stepLine, reached && styles.stepLineReached]} />}
                    </View>
                    <View style={styles.stepTextCol}>
                      <Text style={[styles.stepLabel, reached && styles.stepLabelReached]}>
                        {step.label}
                      </Text>
                      {event && <Text style={styles.stepTime}>{formatTime(event.createdAt)}</Text>}
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {errand.runner && (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Your Envoy</Text>
              <View style={styles.envoyRow}>
                <View style={styles.envoyAvatar}>
                  <Text style={styles.envoyAvatarText}>
                    {errand.runner.user.fullName?.[0]?.toUpperCase() ?? "R"}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.envoyName}>{errand.runner.user.fullName ?? "Your envoy"}</Text>
                  <Text style={styles.envoyPhone}>{errand.runner.user.phone}</Text>
                </View>
                <Pressable
                  style={styles.callButton}
                  onPress={() => Linking.openURL(`tel:${errand.runner!.user.phone}`)}
                >
                  <Ionicons name="call" size={16} color={COLORS.white} />
                </Pressable>
              </View>
            </View>
          )}

          {errand.runner && dropoff?.handoffCode && !dropoff.completedAt && (
            <View style={styles.card}>
              <View style={styles.handoffHeader}>
                <Ionicons name="lock-closed-outline" size={16} color={COLORS.amber} />
                <Text style={styles.cardLabel}>Handoff Code</Text>
              </View>
              <Text style={styles.handoffCode}>{dropoff.handoffCode}</Text>
              <Text style={styles.handoffHint}>Share this code with your envoy to confirm the handoff.</Text>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardLabel}>Drop-off</Text>
            <Text style={styles.cardValue}>{dropoff?.label ?? "—"}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.cardLabel}>
                {errand.business ? "Items subtotal" : "Estimated item cost"}
              </Text>
              <Text style={styles.cardValue}>{itemsCost} ETB</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.cardLabel}>
                {errand.business ? "Delivery fee" : "Base sourcing fee"}
              </Text>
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

          <Pressable
            style={styles.supportRow}
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Runnr Order ${errand.id}`)}
          >
            <Ionicons name="help-buoy-outline" size={18} color={COLORS.navy} />
            <Text style={styles.supportText}>Need help with this order?</Text>
            <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
          </Pressable>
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
  issueCard: { flexDirection: "row", alignItems: "center", gap: 10, borderColor: "#F3D3D3" },
  issueText: { flex: 1, color: "#DC2626", fontSize: 13, fontWeight: "600" },
  cardLabel: { color: COLORS.slate, fontSize: 12, marginBottom: 4 },
  cardValue: { color: COLORS.navy, fontSize: 13, fontWeight: "600" },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  divider: { height: 1, backgroundColor: COLORS.border, marginBottom: 10 },
  totalLabel: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  totalValue: { color: COLORS.amber, fontSize: 15, fontWeight: "800" },
  receiptStatus: { color: COLORS.amber, fontSize: 11, fontWeight: "700", marginTop: 6 },
  stepRow: { flexDirection: "row" },
  stepIndicatorCol: { alignItems: "center", width: 24 },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotReached: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  stepLine: { width: 1.5, flex: 1, minHeight: 22, backgroundColor: COLORS.border },
  stepLineReached: { backgroundColor: COLORS.green },
  stepTextCol: { flex: 1, paddingBottom: 18, paddingLeft: 10 },
  stepLabel: { color: "#9AA6B2", fontSize: 13, fontWeight: "600" },
  stepLabelReached: { color: COLORS.navy },
  stepTime: { color: COLORS.slate, fontSize: 11, marginTop: 2 },
  envoyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  envoyAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  envoyAvatarText: { color: COLORS.amber, fontSize: 16, fontWeight: "800" },
  envoyName: { color: COLORS.navy, fontSize: 14, fontWeight: "700" },
  envoyPhone: { color: COLORS.slate, fontSize: 12, marginTop: 2 },
  callButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  handoffHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  handoffCode: { color: COLORS.navy, fontSize: 28, fontWeight: "800", letterSpacing: 4, marginBottom: 4 },
  handoffHint: { color: COLORS.slate, fontSize: 12 },
  supportRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
  },
  supportText: { flex: 1, color: COLORS.navy, fontSize: 13, fontWeight: "600" },
});
