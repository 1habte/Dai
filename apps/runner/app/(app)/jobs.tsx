import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useCallback, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import {
  acceptErrand,
  getMyActiveErrand,
  isFindPillar,
  listAvailableErrands,
  markStopComplete,
  updateErrandStatus,
  verifyHandoff,
  type ActiveErrand,
  type AvailableErrand,
  type ErrandStatus,
} from "../../lib/errands";
import { LoadingDots } from "../../components/LoadingDots";
import { EmptyState } from "../../components/EmptyState";
import { RunnerMap } from "../../components/RunnerMap";
import { useRunnerProfile } from "../../context/runnerProfile";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ACTIVE_MAP_HEIGHT = 280;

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

interface NextOption {
  status: ErrandStatus;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

// Sourcing (buying the item) only applies to Find jobs — everything else
// (a parcel, a forgotten item, a service drop-off, a queue) is entirely
// driven by confirming stops instead: confirming a pickup advances straight
// to "on the way" on its own, and confirming the dropoff's handoff code is
// what actually marks it delivered. There's deliberately no manual
// "Mark Delivered" button — that used to let a runner skip verifying the
// handoff code entirely.
function nextOptionsFor(errand: ActiveErrand): NextOption[] {
  if (!isFindPillar(errand.type)) return [];
  switch (errand.status) {
    case "runner_assigned":
      return [{ status: "sourcing", label: "Start Sourcing", icon: "search-outline" }];
    case "sourcing":
      return [{ status: "en_route", label: "Heading Back With the Item", icon: "navigate-outline" }];
    default:
      return [];
  }
}

function fee(e: AvailableErrand) {
  const total = Number(e.baseSourcingFeeEtb) + Number(e.distanceFeeEtb);
  return total.toLocaleString();
}

// Opens the device's own maps app for turn-by-turn directions — the
// universal Google Maps URL works on both platforms (opens the app if
// installed, the browser otherwise) without needing a routing engine of
// our own.
function navigateTo(lat: number, lng: number) {
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`);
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
      </KeyboardAvoidingView>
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
  const { myLocation } = useRunnerProfile();
  // The specific status being applied, not just a boolean — with two
  // buttons possibly on screen at once, a shared boolean made BOTH show a
  // spinner the instant either was tapped.
  const [advancingStatus, setAdvancingStatus] = useState<ErrandStatus | null>(null);
  const nextOptions = nextOptionsFor(errand);
  const sortedStops = errand.stops.slice().sort((a, b) => a.order - b.order);
  const nextStop = sortedStops.find((s) => !s.completedAt);
  const mapStops = sortedStops.map((s) => ({
    id: s.id,
    lat: s.lat,
    lng: s.lng,
    type: s.type,
    completedAt: s.completedAt,
  }));

  async function advance(status: ErrandStatus) {
    setAdvancingStatus(status);
    onError(null);
    try {
      onChange(await updateErrandStatus(errand.id, status));
    } catch (err) {
      onError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not update status"));
    } finally {
      setAdvancingStatus(null);
    }
  }

  return (
    <View style={styles.activeContainer}>
      <RunnerMap myLocation={myLocation} stops={mapStops} height={ACTIVE_MAP_HEIGHT} />
      <ScrollView style={styles.flexOne} contentContainerStyle={styles.activeContent} keyboardShouldPersistTaps="handled">
      <View style={styles.activeCard}>
        <View style={styles.activeCardTop}>
          <Text style={styles.jobType}>{TYPE_LABELS[errand.type] ?? errand.type}</Text>
          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>{STATUS_LABELS[errand.status]}</Text>
          </View>
        </View>
        {errand.inputs[0] && <Text style={styles.jobDescription}>{errand.inputs[0].content}</Text>}
        <View style={styles.customerRow}>
          <View style={styles.customerNameRow}>
            <Ionicons name="person-circle-outline" size={16} color={COLORS.slate} />
            <Text style={styles.customerText}>{errand.customer.fullName ?? errand.customer.phone}</Text>
          </View>
          <View style={styles.contactButtons}>
            <Pressable
              style={styles.contactButton}
              onPress={() => router.push({ pathname: "/chat" as never, params: { id: errand.id } })}
            >
              <Ionicons name="chatbubble" size={15} color={COLORS.navy} />
            </Pressable>
            <Pressable
              style={[styles.contactButton, styles.callButton]}
              onPress={() => Linking.openURL(`tel:${errand.customer.phone}`)}
            >
              <Ionicons name="call" size={15} color={COLORS.white} />
            </Pressable>
          </View>
        </View>
      </View>

      <Text style={styles.sectionLabel}>Stops</Text>
      {sortedStops.map((stop) => (
        <StopCard
          key={stop.id}
          stop={stop}
          errandId={errand.id}
          isNext={stop.id === nextStop?.id}
          onVerified={onChange}
        />
      ))}

      {error && <Text style={styles.errorText}>{error}</Text>}

      {nextOptions.length > 0 && (
        <View style={styles.nextActions}>
          {nextOptions.map((opt) => (
            <Pressable
              key={opt.status}
              style={[styles.advanceButton, advancingStatus !== null && styles.acceptButtonDisabled]}
              onPress={() => advance(opt.status)}
              disabled={advancingStatus !== null}
            >
              {advancingStatus === opt.status ? (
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
      </ScrollView>
    </View>
  );
}

function StopCard({
  stop,
  errandId,
  isNext,
  onVerified,
}: {
  stop: ActiveErrand["stops"][number];
  errandId: string;
  isNext: boolean;
  onVerified: (e: ActiveErrand) => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = !!stop.completedAt;
  const needsCode = !!stop.handoffCode;

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      onVerified(await verifyHandoff(errandId, stop.id, code.trim()));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Incorrect code"));
    } finally {
      setBusy(false);
    }
  }

  async function confirmArrival() {
    setBusy(true);
    setError(null);
    try {
      onVerified(await markStopComplete(errandId, stop.id));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not confirm this stop"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.stopCard, isNext && styles.stopCardNext]}>
      <View
        style={[styles.stopBadge, { backgroundColor: stop.type === "dropoff" ? COLORS.amber : COLORS.navy }]}
      >
        {done ? (
          <Ionicons name="checkmark" size={13} color={COLORS.white} />
        ) : (
          <Text style={styles.stopBadgeText}>{stop.order}</Text>
        )}
      </View>
      <View style={styles.stopTextCol}>
        <View style={styles.stopLabelRow}>
          <Text style={styles.stopLabel} numberOfLines={2}>
            {stop.label ?? "Location"}
          </Text>
          {!done && (
            <Pressable style={styles.navigateButton} onPress={() => navigateTo(stop.lat, stop.lng)} hitSlop={6}>
              <Ionicons name="navigate" size={13} color={COLORS.amber} />
              <Text style={styles.navigateButtonText}>Navigate</Text>
            </Pressable>
          )}
        </View>

        {done ? (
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
              style={[styles.codeButton, (code.length < 6 || busy) && styles.codeButtonDisabled]}
              onPress={verify}
              disabled={code.length < 6 || busy}
            >
              {busy ? <LoadingDots size={5} colors={[COLORS.white, COLORS.white, COLORS.white]} /> : <Text style={styles.codeButtonText}>Verify</Text>}
            </Pressable>
          </View>
        ) : (
          <Pressable style={[styles.confirmButton, busy && styles.acceptButtonDisabled]} onPress={confirmArrival} disabled={busy}>
            {busy ? (
              <LoadingDots size={5} colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={15} color={COLORS.navy} />
                <Text style={styles.confirmButtonText}>
                  {stop.type === "pickup" ? "Confirm Pickup" : "Confirm Arrival"}
                </Text>
              </>
            )}
          </Pressable>
        )}
        {error && <Text style={styles.stopError}>{error}</Text>}
      </View>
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
  activeContainer: { flex: 1 },
  activeContent: { padding: 20, paddingTop: 0, paddingBottom: 32 },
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
  customerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  customerNameRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1, minWidth: 0 },
  customerText: { color: COLORS.slate, fontSize: 12.5, fontFamily: FONT.semibold },
  contactButtons: { flexDirection: "row", gap: 8, flexShrink: 0 },
  contactButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  callButton: { backgroundColor: COLORS.navy },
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
    borderWidth: 1.5,
    borderColor: "transparent",
    ...SHADOW.card,
  },
  stopCardNext: { borderColor: COLORS.amberBorder },
  stopBadge: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  stopBadgeText: { color: COLORS.white, fontSize: 11, fontFamily: FONT.extrabold },
  stopTextCol: { flex: 1 },
  stopLabelRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 8 },
  stopLabel: { flex: 1, color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.semibold },
  navigateButton: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 },
  navigateButtonText: { color: COLORS.amber, fontSize: 11.5, fontFamily: FONT.bold },
  stopDoneRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  stopDoneText: { color: COLORS.green, fontSize: 12, fontFamily: FONT.semibold },
  codeRow: { flexDirection: "row", gap: 8 },
  codeInput: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingVertical: 11,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: FONT.bold,
    letterSpacing: 4,
    color: COLORS.navy,
  },
  codeButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 76,
  },
  codeButtonDisabled: { backgroundColor: COLORS.border },
  codeButtonText: { color: COLORS.white, fontSize: 13, fontFamily: FONT.bold },
  confirmButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.bg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
  },
  confirmButtonText: { color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.bold },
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
