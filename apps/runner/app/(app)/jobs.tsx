import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import {
  acceptErrand,
  getMyActiveErrand,
  listAvailableErrands,
  updateErrandStatus,
  verifyHandoff,
  type ActiveErrand,
  type AvailableErrand,
  type ErrandStatus,
} from "../../lib/errands";
import { BottomNav } from "../../components/BottomNav";
import { LoadingDots } from "../../components/LoadingDots";
import { EmptyState } from "../../components/EmptyState";
import { friendlyErrorMessage } from "../../lib/errorMessage";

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

const STATUS_LABELS: Record<ErrandStatus, string> = {
  requested: "Requested",
  escrow_held: "Payment Held",
  runner_assigned: "Assigned to You",
  sourcing: "Sourcing",
  awaiting_customer_approval: "Awaiting Approval",
  purchased: "Purchased",
  en_route: "On The Way",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

// A runner doesn't have to walk every status in order — the two live
// options per state give a shortcut for jobs that don't need on-the-spot
// sourcing before heading out.
const NEXT_STATUS: Partial<Record<ErrandStatus, { status: ErrandStatus; label: string; icon: keyof typeof Ionicons.glyphMap }[]>> = {
  runner_assigned: [
    { status: "sourcing", label: "Start Sourcing", icon: "search-outline" },
    { status: "en_route", label: "Heading to Deliver", icon: "navigate-outline" },
  ],
  sourcing: [{ status: "en_route", label: "Heading to Deliver", icon: "navigate-outline" }],
  awaiting_customer_approval: [{ status: "en_route", label: "Heading to Deliver", icon: "navigate-outline" }],
  purchased: [{ status: "en_route", label: "Heading to Deliver", icon: "navigate-outline" }],
  en_route: [{ status: "delivered", label: "Mark Delivered", icon: "checkmark-circle-outline" }],
};

function fee(e: AvailableErrand) {
  const total = Number(e.baseSourcingFeeEtb) + Number(e.distanceFeeEtb);
  return total.toLocaleString();
}

export default function JobsScreen() {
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
      <View style={styles.header}>
        <Text style={styles.eyebrow}>RUNNR PRO</Text>
        <Text style={styles.title}>{active ? "Active Job" : "Available Jobs"}</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : active ? (
        <ActiveJobView errand={active} onChange={setActive} onError={setError} error={error} />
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

      <BottomNav active="jobs" />
    </View>
  );
}

function ActiveJobView({
  errand,
  onChange,
  onError,
  error,
}: {
  errand: ActiveErrand;
  onChange: (e: ActiveErrand) => void;
  onError: (msg: string | null) => void;
  error: string | null;
}) {
  const [advancing, setAdvancing] = useState(false);
  const nextOptions = NEXT_STATUS[errand.status] ?? [];

  async function advance(status: ErrandStatus) {
    setAdvancing(true);
    onError(null);
    try {
      onChange(await updateErrandStatus(errand.id, status));
    } catch (err) {
      onError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not update status"));
    } finally {
      setAdvancing(false);
    }
  }

  return (
    <View style={styles.activeContainer}>
      <View style={styles.activeCard}>
        <View style={styles.activeCardTop}>
          <Text style={styles.jobType}>{TYPE_LABELS[errand.type] ?? errand.type}</Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>{STATUS_LABELS[errand.status]}</Text>
          </View>
        </View>
        {errand.inputs[0] && <Text style={styles.jobDescription}>{errand.inputs[0].content}</Text>}
        <View style={styles.customerRow}>
          <Ionicons name="person-circle-outline" size={16} color={COLORS.slate} />
          <Text style={styles.customerText}>{errand.customer.fullName ?? errand.customer.phone}</Text>
        </View>
      </View>

      <Text style={styles.sectionLabel}>Stops</Text>
      {errand.stops
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((stop) => (
          <StopCard key={stop.id} stop={stop} errandId={errand.id} onVerified={onChange} />
        ))}

      {error && <Text style={styles.errorText}>{error}</Text>}

      {nextOptions.length > 0 && (
        <View style={styles.nextActions}>
          {nextOptions.map((opt) => (
            <Pressable
              key={opt.status}
              style={[styles.advanceButton, advancing && styles.acceptButtonDisabled]}
              onPress={() => advance(opt.status)}
              disabled={advancing}
            >
              {advancing ? (
                <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
              ) : (
                <>
                  <Ionicons name={opt.icon} size={16} color={COLORS.white} />
                  <Text style={styles.advanceButtonText}>{opt.label}</Text>
                </>
              )}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function StopCard({
  stop,
  errandId,
  onVerified,
}: {
  stop: ActiveErrand["stops"][number];
  errandId: string;
  onVerified: (e: ActiveErrand) => void;
}) {
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsCode = !!stop.handoffCode && !stop.completedAt;

  async function verify() {
    setVerifying(true);
    setError(null);
    try {
      onVerified(await verifyHandoff(errandId, stop.id, code.trim()));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Incorrect code"));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <View style={styles.stopCard}>
      <View
        style={[styles.stopBadge, { backgroundColor: stop.type === "dropoff" ? COLORS.amber : COLORS.navy }]}
      >
        <Text style={styles.stopBadgeText}>{stop.order}</Text>
      </View>
      <View style={styles.stopTextCol}>
        <Text style={styles.stopLabel} numberOfLines={2}>
          {stop.label ?? "Location"}
        </Text>
        {stop.completedAt ? (
          <View style={styles.stopDoneRow}>
            <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
            <Text style={styles.stopDoneText}>Confirmed</Text>
          </View>
        ) : needsCode ? (
          <View style={styles.codeRow}>
            <TextInput
              style={styles.codeInput}
              placeholder="6-digit code"
              placeholderTextColor="#9AA6B2"
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={setCode}
            />
            <Pressable
              style={[styles.codeButton, (code.length < 6 || verifying) && styles.acceptButtonDisabled]}
              onPress={verify}
              disabled={code.length < 6 || verifying}
            >
              {verifying ? <LoadingDots size={5} /> : <Text style={styles.codeButtonText}>Verify</Text>}
            </Pressable>
          </View>
        ) : null}
        {error && <Text style={styles.stopError}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 16 },
  eyebrow: { color: COLORS.slate, fontSize: 11, fontFamily: FONT.bold, letterSpacing: 1 },
  title: { color: COLORS.navy, fontSize: 24, fontFamily: FONT.extrabold, marginTop: 4 },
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
  activeContainer: { flex: 1, padding: 20, paddingTop: 0 },
  activeCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 20,
    ...SHADOW.card,
  },
  activeCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  statusBadge: { backgroundColor: COLORS.amberSoft, borderRadius: RADIUS.pill, paddingVertical: 4, paddingHorizontal: 10 },
  statusBadgeText: { color: COLORS.amber, fontSize: 10.5, fontFamily: FONT.bold },
  customerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  customerText: { color: COLORS.slate, fontSize: 12.5, fontFamily: FONT.semibold },
  sectionLabel: {
    color: COLORS.slate,
    fontSize: 11,
    fontFamily: FONT.bold,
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
  stopBadgeText: { color: COLORS.white, fontSize: 11, fontFamily: FONT.extrabold },
  stopTextCol: { flex: 1 },
  stopLabel: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.semibold, marginBottom: 6 },
  stopDoneRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  stopDoneText: { color: COLORS.green, fontSize: 12, fontFamily: FONT.semibold },
  codeRow: { flexDirection: "row", gap: 8 },
  codeInput: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    letterSpacing: 2,
    color: COLORS.navy,
  },
  codeButton: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  codeButtonText: { color: COLORS.white, fontSize: 12.5, fontFamily: FONT.bold },
  stopError: { color: COLORS.red, fontSize: 11.5, marginTop: 6 },
  nextActions: { gap: 10, marginTop: 6 },
  advanceButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
  },
  advanceButtonText: { color: COLORS.white, fontSize: 13.5, fontFamily: FONT.bold },
});
