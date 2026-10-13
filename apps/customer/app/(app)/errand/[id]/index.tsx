import { COLORS, RADIUS, SHADOW, FONT } from "../../../../lib/theme";
import { useCallback, useEffect, useState } from "react";
import { Animated, Image, Linking, Modal, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFadeIn } from "../../../../hooks/useFadeIn";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { SOCKET_EVENTS, type ErrandStatusUpdate, type RunnerLocationUpdate } from "@runnr/types";
import {
  ErrandDetail,
  ErrandStatus,
  approveReceipt,
  cancelErrand,
  getErrand,
  rateRunner,
  rejectReceipt,
  requestDifferentStore,
  shareErrand,
  verifyItemCharge,
} from "../../../../lib/errands";
import { getSocket } from "../../../../lib/socket";
import { API_URL } from "../../../../lib/api";
import { LocationPickerMap } from "../../../../components/LocationPickerMap";
import { LoadingDots } from "../../../../components/LoadingDots";
import { ScreenHeader } from "../../../../components/ScreenHeader";
import { ConfirmModal } from "../../../../components/ConfirmModal";
import { VoiceNotePlayer } from "../../../../components/VoiceNotePlayer";
import { friendlyErrorMessage } from "../../../../lib/errorMessage";
import { useAppFont } from "../../../../lib/useAppFont";

// Mirrors the backend's own cancellable-statuses check — only used to decide
// whether to show the button at all; the backend still enforces this for real.
const CANCELLABLE_STATUSES: ErrandStatus[] = ["requested", "escrow_held", "runner_assigned", "sourcing"];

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

const TYPE_LABEL_KEY: Record<string, string> = {
  custom_procurement: "typeCustomProcurement",
  forgotten_essentials: "typeForgottenEssentials",
  parcel_transport: "typeParcelTransport",
  document_service: "typeDocumentService",
  queue_holding: "typeQueueHolding",
  service_dropoff: "typeServiceDropoff",
  multi_stop: "typeMultiStop",
  business_order: "typeBusinessOrder",
};

const VEHICLE_LABEL_KEY: Record<string, string> = {
  motorbike: "tracking.vehicleMotorbike",
  bicycle: "tracking.vehicleBicycle",
  on_foot: "tracking.vehicleOnFoot",
  car: "tracking.vehicleCar",
};

// Four phases, each covering several backend statuses — matches every
// status onto the nearest visible step so ones that aren't their own step
// (e.g. escrow_held, sourcing) still light up the tracker sensibly.
const MAIN_STEPS: { key: string; labelKey: string; matches: ErrandStatus[] }[] = [
  { key: "received", labelKey: "tracking.stepRequestReceived", matches: ["requested", "escrow_held"] },
  {
    key: "pickup",
    labelKey: "tracking.stepItemPickup",
    matches: ["runner_assigned", "sourcing", "awaiting_customer_approval", "purchased"],
  },
  { key: "onway", labelKey: "tracking.stepOnTheWay", matches: ["en_route"] },
  { key: "delivered", labelKey: "tracking.stepDelivered", matches: ["delivered", "completed"] },
];

const STATUS_ORDINAL: Record<ErrandStatus, number> = {
  requested: 0,
  escrow_held: 0,
  runner_assigned: 1,
  sourcing: 1,
  awaiting_customer_approval: 1,
  purchased: 1,
  en_route: 2,
  delivered: 3,
  completed: 3,
  cancelled: -1,
  disputed: -1,
};

const PHASE_COPY: { headlineKey: string; subtitleKey: string }[] = [
  { headlineKey: "tracking.phase0Headline", subtitleKey: "tracking.phase0Subtitle" },
  { headlineKey: "tracking.phase1Headline", subtitleKey: "tracking.phase1Subtitle" },
  { headlineKey: "tracking.phase2Headline", subtitleKey: "tracking.phase2Subtitle" },
  { headlineKey: "tracking.phase3Headline", subtitleKey: "tracking.phase3Subtitle" },
];

const STEP_ICONS: (keyof typeof Ionicons.glyphMap)[] = [
  "document-text-outline",
  "bag-handle-outline",
  "bicycle-outline",
  "home-outline",
];

export default function ErrandTrackingScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [errand, setErrand] = useState<ErrandDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState<"cancel" | "reject" | null>(null);
  const [ratingDraft, setRatingDraft] = useState(0);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [ratingModalDismissed, setRatingModalDismissed] = useState(false);
  const [liveRunnerLocation, setLiveRunnerLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [sharing, setSharing] = useState(false);
  // A native Android ScrollView intercepts touches for its children based on
  // vertical drag distance — including a second finger mid-pinch on the
  // embedded map — which is what made the whole screen pan/zoom instead of
  // just the map. Disabling scroll for the duration of any touch that starts
  // on the map hands it full, uncontested gesture control.
  const [mapInteracting, setMapInteracting] = useState(false);
  const fadeAnim = useFadeIn(80);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await getErrand(id);
      // This screen has three independent triggers for a reload (a 6s
      // poll, a socket status event, focus) with no request sequencing —
      // a poll request already in flight when a rating is submitted can
      // resolve afterward with stale pre-rating data and silently
      // overwrite it back to unrated, which is what made the rating
      // modal/card reappear right after a successful submit. A rating is
      // write-once server-side (the backend itself rejects a second one),
      // so it's always safe to keep an already-set local rating over a
      // reload that claims there isn't one.
      setErrand((prev) =>
        prev && prev.customerRating != null && data.customerRating == null
          ? { ...data, customerRating: prev.customerRating }
          : data,
      );
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("tracking.loadErrorFallback")));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Live runner position over the same socket the (future) runner app pushes
  // updates through — the backend also broadcasts on the existing REST
  // PATCH /runners/location path, so this works today even with no runner
  // app yet. Falls back to the last REST-fetched position until one arrives.
  useEffect(() => {
    const trackable =
      errand?.runner && !["cancelled", "disputed", "delivered", "completed"].includes(errand.status);
    if (!trackable) {
      setLiveRunnerLocation(null);
      return;
    }

    const errandId = errand!.id;
    const socket = getSocket();
    socket.emit("errand:join", errandId);

    function onLocation(update: RunnerLocationUpdate) {
      if (update.errandId === errandId) {
        setLiveRunnerLocation({ lat: update.lat, lng: update.lng });
      }
    }
    socket.on(SOCKET_EVENTS.RUNNER_LOCATION, onLocation);

    return () => {
      socket.off(SOCKET_EVENTS.RUNNER_LOCATION, onLocation);
    };
  }, [errand?.id, errand?.runner, errand?.status]);

  // Live status updates (an envoy accepting, in particular) — re-fetches
  // the full detail rather than trusting the bare status string in the
  // event, since an assignment also brings in the envoy's own info.
  useEffect(() => {
    if (!errand?.id) return;
    const errandId = errand.id;
    const socket = getSocket();
    socket.emit("errand:join", errandId);

    function onStatus(update: ErrandStatusUpdate) {
      if (update.errandId === errandId) load();
    }
    socket.on(SOCKET_EVENTS.ERRAND_STATUS, onStatus);

    return () => {
      socket.off(SOCKET_EVENTS.ERRAND_STATUS, onStatus);
    };
  }, [errand?.id, load]);

  // Polling fallback alongside the socket listener above — this screen used
  // to rely purely on the live event, so any missed one (a reconnect, a
  // room-join that hadn't landed yet, a dropped mobile connection) left it
  // stuck showing a stale status indefinitely, with nothing to self-correct
  // until a manual pull-to-refresh. A slow poll catches up within a few
  // seconds either way, same safety net Home's own mini-panel already has.
  useEffect(() => {
    if (!errand?.id) return;
    const terminal = ["cancelled", "disputed", "delivered", "completed"].includes(errand.status);
    if (terminal) return;
    const timer = setInterval(load, 6000);
    return () => clearInterval(timer);
  }, [errand?.id, errand?.status, load]);

  // Pops up the moment the handoff code is verified and the errand lands on
  // delivered/completed — rating was previously just another card at the
  // bottom of the screen, easy to miss if you didn't scroll back down to it.
  const isCompletedForRating = errand?.status === "delivered" || errand?.status === "completed";
  useEffect(() => {
    if (isCompletedForRating && errand?.runner && errand.customerRating == null && !ratingModalDismissed) {
      setRatingModalVisible(true);
    }
  }, [isCompletedForRating, errand?.runner, errand?.customerRating, ratingModalDismissed]);

  // Closes itself once a rating actually lands — whether that happened via
  // this modal's own Submit or (if dismissed) the same rating card still
  // further down the screen.
  useEffect(() => {
    if (errand?.customerRating != null) setRatingModalVisible(false);
  }, [errand?.customerRating]);

  async function runAction(action: () => Promise<ErrandDetail>) {
    setActionError(null);
    setSubmitting(true);
    try {
      const updated = await action();
      setErrand(updated);
    } catch (err) {
      setActionError(friendlyErrorMessage(err instanceof Error ? err.message : t("tracking.genericErrorFallback")));
    } finally {
      setSubmitting(false);
    }
  }

  // Approving is what tells the backend the exact declared amount is real —
  // only then does it charge for it, so the checkout link only exists once
  // this call comes back. See ErrandsService.approveReceipt.
  async function approveAndPay() {
    setActionError(null);
    setSubmitting(true);
    try {
      const updated = await approveReceipt(errand!.id);
      setErrand(updated);
      if (updated.receipt?.chargeCheckoutUrl) {
        // In-app checkout tab instead of the external browser — see
        // new-errand.tsx's submit() for the full reasoning.
        await WebBrowser.openAuthSessionAsync(updated.receipt.chargeCheckoutUrl, `${API_URL}/payment-return?flow=item`);
        const verified = await verifyItemCharge(errand!.id).catch(() => null);
        if (verified) setErrand(verified);
      }
    } catch (err) {
      setActionError(friendlyErrorMessage(err instanceof Error ? err.message : t("tracking.genericErrorFallback")));
    } finally {
      setSubmitting(false);
    }
  }

  // Opens the OS share sheet with a link anyone can open in a plain browser
  // — no Dai account, no login — to watch this same order live. A failed
  // share (the user backing out of the sheet included) isn't worth a hard
  // error; the button just stops spinning.
  async function shareTrip() {
    if (!errand) return;
    setSharing(true);
    try {
      const url = await shareErrand(errand.id);
      await Share.share({ message: `Track my Dai order live: ${url}` });
    } catch {
      // Best-effort.
    } finally {
      setSharing(false);
    }
  }

  const dropoff = errand?.stops.find((s) => s.type === "dropoff") ?? errand?.stops[0];
  // Business orders have a real, exactly-tracked item cost (actual product
  // prices) that's genuinely part of what's charged through the app. Every
  // other errand type's "item cost" was just the customer's own optional
  // budget ceiling, not money RUNNR ever collects — whatever a parcel,
  // errand, or shopping trip actually costs gets settled directly between
  // customer and envoy, so it doesn't belong in this total at all.
  const itemsCost = errand?.business
    ? errand.orderItems.reduce((sum, item) => sum + item.quantity * item.unitPriceEtb, 0)
    : 0;
  const total = errand
    ? itemsCost + errand.baseSourcingFeeEtb + errand.distanceFeeEtb + errand.serviceFeeEtb
    : 0;
  const ordinal = errand ? STATUS_ORDINAL[errand.status] : -1;
  // The runner's "Arrived" tap (markArrived) doesn't change errand.status at
  // all — still en_route until the handoff code is actually verified — so
  // this swaps just the "On The Way" step's copy once they're physically
  // there, rather than adding a whole new status/stepper position for it.
  const hasArrivedAtDropoff = errand?.status === "en_route" && dropoff?.arrivedAt != null;
  const isTerminalIssue = errand?.status === "cancelled" || errand?.status === "disputed";
  const isCompleted = errand?.status === "delivered" || errand?.status === "completed";

  const pill = isTerminalIssue
    ? {
        icon: errand?.status === "cancelled" ? "close-circle" : "alert-circle",
        label: errand?.status === "cancelled" ? t("tracking.statusCancelled") : t("tracking.statusDisputed"),
        color: "#DC2626",
      }
    : ordinal === 3
      ? { icon: "checkmark-circle", label: t("tracking.statusDelivered"), color: COLORS.green }
      : ordinal === 2
        ? { icon: "bicycle", label: t("tracking.statusOnTheWay"), color: COLORS.amber }
        : ordinal === 1
          ? { icon: "cube", label: t("tracking.statusInProgress"), color: COLORS.amber }
          : { icon: "time", label: t("tracking.statusRequested"), color: COLORS.amber };

  return (
    <View style={styles.container}>
      <ScreenHeader title={t("tracking.headerTitle")} fallbackHref="/" />

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : error || !errand ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error ?? t("tracking.errandNotFound")}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: 56 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
          scrollEnabled={!mapInteracting}
        >
        <Animated.View style={fadeAnim}>
          <View style={styles.card}>
            <View style={[styles.statusPill, { backgroundColor: pill.color }]}>
              <Ionicons name={pill.icon as keyof typeof Ionicons.glyphMap} size={14} color={COLORS.white} />
              <Text style={[styles.statusPillText, { fontFamily: font("bold") }]}>{pill.label}</Text>
            </View>

            {isTerminalIssue ? (
              <>
                <Text style={[styles.headline, { fontFamily: font("extrabold") }]}>
                  {errand.status === "cancelled" ? t("tracking.cancelledHeadline") : t("tracking.disputedHeadline")}
                </Text>
                <Text style={[styles.subtitle, { marginBottom: 0, fontFamily: font("regular") }]}>
                  {errand.status === "cancelled" ? t("tracking.cancelledSubtitle") : t("tracking.disputedSubtitle")}
                </Text>
              </>
            ) : (
              <>
                <Text
                  style={[
                    styles.headline,
                    { fontFamily: font("extrabold") },
                    ordinal === MAIN_STEPS.length - 1 && styles.headlineNoSubtitle,
                  ]}
                >
                  {hasArrivedAtDropoff ? t("tracking.phaseArrivedHeadline") : t(PHASE_COPY[ordinal].headlineKey)}
                </Text>
                {ordinal !== MAIN_STEPS.length - 1 && (
                  <Text style={[styles.subtitle, { fontFamily: font("regular") }]}>
                    {hasArrivedAtDropoff ? t("tracking.phaseArrivedSubtitle") : t(PHASE_COPY[ordinal].subtitleKey)}
                  </Text>
                )}

                <View style={styles.hStepperRow}>
                  <View style={styles.hStepperTrack} />
                  <View
                    style={[
                      styles.hStepperFill,
                      // The fill's `left` is already inset by one column-half
                      // (matching the track), so its width has to scale
                      // within the REMAINING span (100% minus both insets),
                      // not the full row — using the full 100% here is what
                      // let the fill run past the last dot off the right
                      // edge once ordinal reached its max value.
                      { width: `${(ordinal / (MAIN_STEPS.length - 1)) * (100 - 200 / (MAIN_STEPS.length * 2))}%` },
                    ]}
                  />
                  {MAIN_STEPS.map((step, i) => {
                    const reached = ordinal >= i;
                    const isLast = i === MAIN_STEPS.length - 1;
                    const current = ordinal === i;
                    // The final step has nothing further to be "in progress"
                    // toward — being current there means it's actually done,
                    // not still underway. Every other current step (e.g.
                    // "Item Pickup" while the envoy is still fetching the
                    // item) must NOT render as done — that's what read as
                    // "pickup confirmed" before it actually happened.
                    const done = reached && (!current || isLast);
                    return (
                      <View key={step.key} style={styles.hStepperItem}>
                        <View
                          style={[
                            styles.hStepDot,
                            done && styles.hStepDotDone,
                            current && !isLast && styles.hStepDotCurrent,
                          ]}
                        >
                          <Ionicons
                            name={STEP_ICONS[i]}
                            size={13}
                            color={done || (current && !isLast) ? COLORS.white : COLORS.muted}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
                <View style={styles.hStepperLabelsRow}>
                  {MAIN_STEPS.map((step) => (
                    <Text
                      key={step.key}
                      style={[styles.hStepperLabel, { fontFamily: font("semibold") }]}
                      numberOfLines={1}
                    >
                      {step.key === "onway" && hasArrivedAtDropoff ? t("tracking.stepArrived") : t(step.labelKey)}
                    </Text>
                  ))}
                </View>
              </>
            )}
          </View>

          {!isCompleted && (
            <View
              style={styles.mapCard}
              onTouchStart={() => setMapInteracting(true)}
              onTouchEnd={() => setMapInteracting(false)}
              onTouchCancel={() => setMapInteracting(false)}
            >
              <LocationPickerMap
                stops={errand.stops.map((s) => ({ lat: s.lat, lng: s.lng, kind: s.type }))}
                runnerLocation={
                  liveRunnerLocation ??
                  (errand.runner?.currentLat != null && errand.runner?.currentLng != null
                    ? { lat: errand.runner.currentLat, lng: errand.runner.currentLng }
                    : null)
                }
                height={260}
              />
              {(liveRunnerLocation || errand.runner?.currentLat != null) && (
                <View style={styles.mapCaptionRow}>
                  {liveRunnerLocation && <View style={styles.liveDot} />}
                  <Text style={styles.mapCaption}>
                    {liveRunnerLocation ? t("tracking.liveLabel") : t("tracking.lastKnownLocation")}
                  </Text>
                </View>
              )}
            </View>
          )}

          {errand.business && (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>{t("tracking.orderedFrom", { name: errand.business.name })}</Text>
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

          <View style={styles.card}>
            <Text style={[styles.cardLabel, { fontFamily: font("regular") }]}>
              {TYPE_LABEL_KEY[errand.type] ? t(`common.${TYPE_LABEL_KEY[errand.type]}`) : errand.type}
            </Text>
            {(() => {
              const voiceUrl = errand.inputs.find((i) => i.kind === "voice_note")?.content;
              return voiceUrl ? <VoiceNotePlayer uri={voiceUrl} /> : null;
            })()}
            {(() => {
              const text = errand.inputs.find((i) => i.kind === "text")?.content;
              return text ? <Text style={styles.cardValue}>{text}</Text> : null;
            })()}
          </View>

          {errand.runner && (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>{t("tracking.yourEnvoy")}</Text>
              <View style={styles.envoyRow}>
                {errand.runner.user.photoUrl ? (
                  <Image source={{ uri: errand.runner.user.photoUrl }} style={styles.envoyAvatar} />
                ) : (
                  <View style={styles.envoyAvatarFallback}>
                    <Text style={styles.envoyAvatarText}>
                      {errand.runner.user.fullName?.[0]?.toUpperCase() ?? "R"}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.envoyName}>{errand.runner.user.fullName ?? t("tracking.yourEnvoyFallback")}</Text>
                  <Text style={styles.envoyMeta}>
                    {VEHICLE_LABEL_KEY[errand.runner.vehicleType]
                      ? t(VEHICLE_LABEL_KEY[errand.runner.vehicleType])
                      : errand.runner.vehicleType}{" "}
                    · ★{" "}
                    {errand.runner.rating.toFixed(1)}
                  </Text>
                  <Text style={styles.envoyPhone}>{errand.runner.user.phone}</Text>
                </View>
                <Pressable
                  style={styles.chatButton}
                  onPress={() =>
                    // The chat.tsx route is brand new — expo-router's generated
                    // route types (.expo/types/router.d.ts) only refresh while
                    // `expo start` is running, so this cast just gets past a
                    // stale type list; the file/route itself is real.
                    router.push({ pathname: "/errand/[id]/chat" as never, params: { id: errand.id } })
                  }
                >
                  <Ionicons name="chatbubble" size={16} color={COLORS.navy} />
                </Pressable>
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
                <Text style={styles.cardLabel}>{t("tracking.handoffCode")}</Text>
              </View>
              <Text style={styles.handoffCode}>{dropoff.handoffCode}</Text>
              <Text style={styles.handoffHint}>{t("tracking.handoffHint")}</Text>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardLabel}>{t("tracking.dropoff")}</Text>
            <Text style={styles.cardValue}>{dropoff?.label ?? "—"}</Text>
          </View>

          <View style={styles.card}>
            {errand.business && (
              <View style={styles.row}>
                <Text style={styles.cardLabel}>{t("tracking.itemsSubtotal")}</Text>
                <Text style={styles.cardValue}>{itemsCost} ETB</Text>
              </View>
            )}
            <View style={styles.row}>
              <Text style={styles.cardLabel}>
                {errand.business ? t("tracking.deliveryFee") : t("tracking.baseFee")}
              </Text>
              <Text style={styles.cardValue}>{errand.baseSourcingFeeEtb} ETB</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.cardLabel}>{t("tracking.distanceFee")}</Text>
              <Text style={styles.cardValue}>{errand.distanceFeeEtb} ETB</Text>
            </View>
            {errand.serviceFeeEtb > 0 && (
              <View style={styles.row}>
                <Text style={styles.cardLabel}>{t("tracking.serviceFee")}</Text>
                <Text style={styles.cardValue}>{errand.serviceFeeEtb} ETB</Text>
              </View>
            )}
            <View style={styles.divider} />
            <View style={styles.row}>
              <Text style={styles.totalLabel}>{t("tracking.total")}</Text>
              <Text style={styles.totalValue}>{total} ETB</Text>
            </View>
          </View>

          {errand.receipt && (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>{t("tracking.receipt")}</Text>
              {errand.receipt.photoUrl && (
                <Image source={{ uri: errand.receipt.photoUrl }} style={styles.receiptPhoto} resizeMode="cover" />
              )}
              <Text style={styles.cardValue}>{errand.receipt.declaredAmountEtb} ETB</Text>
              <Text style={styles.receiptStatus}>
                {errand.receipt.chargeStatus === "held"
                  ? t("tracking.approved")
                  : errand.receipt.chargeStatus === "failed"
                    ? t("tracking.paymentFailed")
                    : errand.receipt.chargeStatus === "pending"
                      ? t("tracking.paymentPending")
                      : t("tracking.awaitingApproval")}
              </Text>
              {errand.receipt.chargeStatus !== "held" &&
                errand.receipt.chargeStatus !== "pending" &&
                !isTerminalIssue && (
                <>
                  {!errand.receipt.approvedByCustomer && (
                    <Pressable
                      style={styles.receiptAltButton}
                      onPress={() => runAction(() => requestDifferentStore(errand!.id))}
                      disabled={submitting}
                    >
                      <Text style={styles.receiptAltText}>{t("tracking.checkAnotherStore")}</Text>
                    </Pressable>
                  )}
                  <View style={styles.receiptActionsRow}>
                    {!errand.receipt.approvedByCustomer && (
                      <Pressable
                        style={styles.receiptRejectButton}
                        onPress={() => setConfirmOpen("reject")}
                        disabled={submitting}
                      >
                        <Text style={styles.receiptRejectText}>{t("tracking.reject")}</Text>
                      </Pressable>
                    )}
                    <Pressable
                      style={styles.receiptApproveButton}
                      onPress={approveAndPay}
                      disabled={submitting}
                    >
                      {submitting ? (
                        <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
                      ) : (
                        <Text style={styles.receiptApproveText}>
                          {errand.receipt.chargeStatus === "failed"
                            ? t("tracking.retryPayment")
                            : t("tracking.approve")}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </>
                )}
            </View>
          )}

          {isCompleted && errand.runner && (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>{t("tracking.rateYourEnvoy")}</Text>
              {errand.customerRating != null ? (
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Ionicons
                      key={n}
                      name={n <= errand.customerRating! ? "star" : "star-outline"}
                      size={26}
                      color={COLORS.amber}
                    />
                  ))}
                </View>
              ) : ratingModalDismissed ? (
                // The congratulations modal already covers rating right after
                // delivery — this editable picker only exists as a fallback
                // for someone who dismissed that modal with "Not Now" and
                // wants to rate later from here instead.
                <>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable key={n} onPress={() => setRatingDraft(n)} hitSlop={4}>
                        <Ionicons
                          name={n <= ratingDraft ? "star" : "star-outline"}
                          size={30}
                          color={COLORS.amber}
                        />
                      </Pressable>
                    ))}
                  </View>
                  <Pressable
                    style={[styles.submitRatingButton, ratingDraft === 0 && styles.submitRatingButtonDisabled]}
                    onPress={() => runAction(() => rateRunner(errand.id, ratingDraft))}
                    disabled={ratingDraft === 0 || submitting}
                  >
                    {submitting ? (
                      <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
                    ) : (
                      <Text style={styles.submitRatingText}>{t("tracking.submitRating")}</Text>
                    )}
                  </Pressable>
                </>
              ) : (
                // The rating modal is still up (or about to appear) — this
                // card just waits with plain, non-interactive stars instead
                // of showing a second, duplicate star picker underneath it.
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Ionicons key={n} name="star-outline" size={26} color={COLORS.border} />
                  ))}
                </View>
              )}
            </View>
          )}

          {actionError && <Text style={styles.error}>{actionError}</Text>}

          {CANCELLABLE_STATUSES.includes(errand.status) && (
            <Pressable
              style={styles.cancelRow}
              onPress={() => setConfirmOpen("cancel")}
              disabled={submitting}
            >
              {cancelling ? (
                <LoadingDots size={6} colors={["#DC2626", "#DC2626", "#DC2626"]} />
              ) : (
                <Text style={[styles.cancelRowText, { fontFamily: font("bold") }]}>{t("tracking.cancelRequest")}</Text>
              )}
            </Pressable>
          )}

          {!isCompleted && !isTerminalIssue && (
            <Pressable style={styles.supportRow} onPress={shareTrip} disabled={sharing}>
              <View style={styles.supportIconWrap}>
                {sharing ? (
                  <LoadingDots size={5} colors={[COLORS.amber, COLORS.amber, COLORS.amber]} />
                ) : (
                  <Ionicons name="share-social" size={18} color={COLORS.amber} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.supportTitle, { fontFamily: font("bold") }]}>{t("tracking.shareTrip")}</Text>
                <Text style={[styles.supportText, { fontFamily: font("regular") }]}>
                  {t("tracking.shareTripSubtitle")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
            </Pressable>
          )}

          {!isCompleted && (
            <Pressable style={styles.supportRow} onPress={() => router.push("/profile/support")}>
              <View style={styles.supportIconWrap}>
                <Ionicons name="shield-checkmark" size={18} color={COLORS.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.supportTitle, { fontFamily: font("bold") }]}>{t("tracking.needHelp")}</Text>
                <Text style={[styles.supportText, { fontFamily: font("regular") }]}>
                  {t("tracking.contactSupport")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
            </Pressable>
          )}
        </Animated.View>
        </ScrollView>
      )}

      <ConfirmModal
        visible={confirmOpen != null}
        icon={confirmOpen === "cancel" ? "close-circle-outline" : "alert-circle-outline"}
        danger
        title={confirmOpen === "cancel" ? t("tracking.cancelConfirmTitle") : t("tracking.rejectConfirmTitle")}
        message={
          confirmOpen === "cancel"
            ? t("tracking.cancelConfirmMessage")
            : t("tracking.rejectConfirmMessage", { amount: errand?.distanceFeeEtb ?? 0 })
        }
        confirmLabel={confirmOpen === "cancel" ? t("tracking.cancelRequest") : t("tracking.reject")}
        cancelLabel={t("tracking.neverMind")}
        onCancel={() => setConfirmOpen(null)}
        onConfirm={() => {
          const action = confirmOpen;
          setConfirmOpen(null);
          if (!errand) return;
          if (action === "cancel") {
            setCancelling(true);
            runAction(() => cancelErrand(errand.id)).finally(() => setCancelling(false));
          }
          if (action === "reject") runAction(() => rejectReceipt(errand.id));
        }}
      />

      <Modal visible={ratingModalVisible} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.ratingBackdrop}>
          <View style={styles.ratingCard}>
            <View style={styles.ratingIconWrap}>
              <Ionicons name="checkmark" size={30} color={COLORS.white} />
            </View>
            <Text style={styles.ratingTitle}>{t("tracking.deliveredExclaim")}</Text>
            <Text style={styles.ratingSubtitle}>
              {t("tracking.howWasEnvoy", { name: errand?.runner?.user.fullName ?? t("tracking.yourEnvoyFallback") })}
            </Text>

            <View style={[styles.starsRow, { marginTop: 20 }]}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRatingDraft(n)} hitSlop={4}>
                  <Ionicons name={n <= ratingDraft ? "star" : "star-outline"} size={34} color={COLORS.amber} />
                </Pressable>
              ))}
            </View>

            <Pressable
              style={[styles.submitRatingButton, ratingDraft === 0 && styles.submitRatingButtonDisabled]}
              onPress={() => {
                if (!errand) return;
                runAction(() => rateRunner(errand.id, ratingDraft));
              }}
              disabled={ratingDraft === 0 || submitting}
            >
              {submitting ? (
                <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
              ) : (
                <Text style={styles.submitRatingText}>{t("tracking.submitRating")}</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.ratingDismiss}
              onPress={() => {
                setRatingModalVisible(false);
                setRatingModalDismissed(true);
              }}
            >
              <Text style={styles.ratingDismissText}>{t("tracking.notNow")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  error: { color: "#DC2626", fontSize: 13 },
  scroll: { padding: 20, paddingBottom: 32 },
  statusPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  statusPillText: { color: COLORS.white, fontSize: 13, fontFamily: FONT.bold },
  headline: { color: "#111827", fontSize: 21, fontFamily: FONT.extrabold, marginBottom: 6, lineHeight: 27 },
  headlineNoSubtitle: { marginBottom: 20 },
  subtitle: { color: COLORS.slate, fontSize: 13.5, marginBottom: 20, lineHeight: 19 },
  hStepperRow: { flexDirection: "row", alignItems: "center", height: 26 },
  hStepperItem: { flex: 1, alignItems: "center", justifyContent: "center" },
  // The connecting line is one continuous bar spanning dot-center to
  // dot-center (inset by half a column width on each side) instead of a
  // separate segment nested inside each step's own flex box — nesting it
  // there left every dot sitting at the LEFT edge of its column instead of
  // centered under its label, since the trailing line (not the dot) was
  // what actually filled the rest of that box's width.
  hStepperTrack: {
    position: "absolute",
    left: `${100 / (MAIN_STEPS.length * 2)}%`,
    right: `${100 / (MAIN_STEPS.length * 2)}%`,
    top: 12,
    height: 2,
    backgroundColor: "#E4E9EF",
  },
  hStepperFill: {
    position: "absolute",
    left: `${100 / (MAIN_STEPS.length * 2)}%`,
    top: 12,
    height: 2,
    backgroundColor: COLORS.amber,
  },
  hStepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    borderWidth: 2,
    borderColor: "#E4E9EF",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  hStepDotDone: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  hStepDotCurrent: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  hStepperLabelsRow: { flexDirection: "row", marginTop: 6 },
  hStepperLabel: { flex: 1, color: COLORS.slate, fontSize: 9.5, fontFamily: FONT.semibold, textAlign: "center" },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 14,
    ...SHADOW.card,
  },
  mapCard: {
    // Full-bleed to the screen edges — a map reads as more useful wider,
    // and rounded corners against the screen edge would just leave an
    // odd-looking notch at each side.
    marginHorizontal: -20,
    overflow: "hidden",
    marginBottom: 14,
    backgroundColor: COLORS.white,
  },
  mapCaptionRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 10 },
  mapCaption: { color: COLORS.slate, fontSize: 11, fontFamily: FONT.semibold, textAlign: "center" },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.green },
  cardLabel: { color: COLORS.slate, fontSize: 12, marginBottom: 4 },
  cardValue: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.semibold },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  divider: { height: 1, backgroundColor: COLORS.border, marginBottom: 10 },
  totalLabel: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.bold },
  totalValue: { color: COLORS.amber, fontSize: 15, fontFamily: FONT.extrabold },
  receiptStatus: { color: COLORS.amber, fontSize: 11, fontFamily: FONT.bold, marginTop: 6 },
  receiptPhoto: { width: "100%", height: 180, borderRadius: RADIUS.md, marginBottom: 10, backgroundColor: COLORS.bg },
  envoyRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  envoyAvatar: { width: 64, height: 64, borderRadius: 32 },
  envoyAvatarFallback: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  envoyAvatarText: { color: COLORS.amber, fontSize: 22, fontFamily: FONT.extrabold },
  envoyName: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold },
  envoyMeta: { color: COLORS.slate, fontSize: 12.5, marginTop: 2 },
  envoyPhone: { color: COLORS.slate, fontSize: 12.5, marginTop: 1, fontFamily: FONT.semibold },
  chatButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  callButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  handoffHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  handoffCode: { color: COLORS.navy, fontSize: 28, fontFamily: FONT.extrabold, letterSpacing: 4, marginBottom: 4 },
  handoffHint: { color: COLORS.slate, fontSize: 12 },
  supportRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 12,
    ...SHADOW.card,
  },
  supportIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(242,43,29,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  supportTitle: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.bold },
  supportText: { color: COLORS.slate, fontSize: 12.5, marginTop: 1 },
  receiptAltButton: {
    borderWidth: 1.5,
    borderColor: COLORS.amberBorder,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 14,
  },
  receiptAltText: { color: COLORS.amber, fontSize: 13, fontFamily: FONT.bold },
  receiptActionsRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  receiptRejectButton: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  receiptRejectText: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.bold },
  receiptApproveButton: {
    flex: 1,
    backgroundColor: COLORS.green,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  receiptApproveText: { color: COLORS.white, fontSize: 13, fontFamily: FONT.bold },
  starsRow: { flexDirection: "row", gap: 6, marginTop: 4, marginBottom: 4 },
  submitRatingButton: {
    alignSelf: "stretch",
    backgroundColor: COLORS.amber,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 12,
  },
  submitRatingButtonDisabled: { opacity: 0.5 },
  submitRatingText: { color: COLORS.white, fontSize: 13, fontFamily: FONT.bold },
  cancelRow: { alignItems: "center", paddingVertical: 14, marginBottom: 4 },
  cancelRowText: { color: "#DC2626", fontSize: 13, fontFamily: FONT.bold },
  ratingBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24,24,24,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  ratingCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
  },
  ratingIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.green,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  ratingTitle: { color: COLORS.navy, fontSize: 20, fontFamily: FONT.extrabold, marginBottom: 4 },
  ratingSubtitle: { color: COLORS.slate, fontSize: 13.5, textAlign: "center" },
  ratingDismiss: { marginTop: 14, padding: 6 },
  ratingDismissText: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
});
