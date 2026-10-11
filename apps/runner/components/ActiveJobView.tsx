import { COLORS, FONT, RADIUS, SHADOW } from "../lib/theme";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import * as ImagePicker from "expo-image-picker";
import {
  isFindPillar,
  markArrived,
  markStopComplete,
  requiresReceiptApproval,
  submitReceipt,
  updateErrandStatus,
  verifyHandoff,
  type ActiveErrand,
  type ErrandStatus,
} from "../lib/errands";
import { LoadingDots } from "./LoadingDots";
import { RunnerMap } from "./RunnerMap";
import { VoiceNotePlayer } from "./VoiceNotePlayer";
import { useRunnerProfile } from "../context/runnerProfile";
import { friendlyErrorMessage } from "../lib/errorMessage";
import { useAppFont } from "../lib/useAppFont";

const ACTIVE_MAP_HEIGHT = 280;
// Fully collapsed once scrolled — the content below should be able to take
// the whole screen, not just gain a little extra room.
const ACTIVE_MAP_MIN_HEIGHT = 0;

export const TYPE_LABEL_KEY: Record<string, string> = {
  custom_procurement: "errandTypes.customProcurement",
  forgotten_essentials: "errandTypes.forgottenEssentials",
  parcel_transport: "errandTypes.parcelTransport",
  document_service: "errandTypes.documentService",
  queue_holding: "errandTypes.queueHolding",
  service_dropoff: "errandTypes.serviceDropoff",
  multi_stop: "errandTypes.multiStop",
  business_order: "errandTypes.businessOrder",
};

export const STATUS_LABEL_KEY: Record<ErrandStatus, string> = {
  requested: "jobStatus.requested",
  escrow_held: "jobStatus.escrowHeld",
  runner_assigned: "jobStatus.accepted",
  sourcing: "jobStatus.sourcing",
  awaiting_customer_approval: "jobStatus.awaitingApproval",
  purchased: "jobStatus.purchased",
  en_route: "jobStatus.enRoute",
  delivered: "jobStatus.delivered",
  completed: "jobStatus.completed",
  cancelled: "jobStatus.cancelled",
  disputed: "jobStatus.disputed",
};

interface NextOption {
  status: ErrandStatus;
  labelKey: string;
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
      return [{ status: "sourcing", labelKey: "activeJob.startSourcing", icon: "search-outline" }];
    case "sourcing":
      // custom_procurement/forgotten_essentials need the customer to
      // approve (and pay for) the declared price first — ReceiptCard below
      // handles that step instead of a plain advance button.
      return requiresReceiptApproval(errand.type)
        ? []
        : [{ status: "en_route", labelKey: "activeJob.headingBack", icon: "navigate-outline" }];
    case "awaiting_customer_approval":
      // Only unlocked once the item-cost charge has actually cleared — see
      // the same guard server-side in ErrandsService.updateStatus.
      return errand.receipt?.chargeStatus === "held"
        ? [{ status: "purchased", labelKey: "activeJob.markPurchased", icon: "checkmark-done-outline" }]
        : [];
    case "purchased":
      return [{ status: "en_route", labelKey: "activeJob.headingBack", icon: "navigate-outline" }];
    default:
      return [];
  }
}

// Every stop just showed its raw ordinal position (1, 2, 3…) — meaningless
// on its own. This gives each one the label a runner actually needs: which
// one is the pickup, and which numbered drop-off it is when there's more
// than one (skips the number entirely when there's only one of a kind).
function stopKindLabelKey(stop: ActiveErrand["stops"][number]) {
  return stop.type === "pickup"
    ? "activeJob.pickup"
    : stop.type === "dropoff"
      ? "activeJob.dropoff"
      : "activeJob.serviceLocation";
}

function stopKindIndex(stops: ActiveErrand["stops"], stop: ActiveErrand["stops"][number]): number | null {
  const sameType = stops.filter((s) => s.type === stop.type);
  if (sameType.length <= 1) return null;
  return sameType.findIndex((s) => s.id === stop.id) + 1;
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

// Opens the device's own maps app for turn-by-turn directions — the
// universal Google Maps URL works on both platforms (opens the app if
// installed, the browser otherwise) without needing a routing engine of
// our own.
function navigateTo(lat: number, lng: number) {
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`);
}

export function ActiveJobView({
  errand,
  onChange,
  onError,
  error,
  onFinish,
}: {
  errand: ActiveErrand;
  onChange: (e: ActiveErrand) => void;
  onError: (msg: string | null) => void;
  error: string | null;
  onFinish: () => void;
}) {
  const { t } = useTranslation();
  const font = useAppFont();
  const { myLocation } = useRunnerProfile();
  const insets = useSafeAreaInsets();
  // The specific status being applied, not just a boolean — with two
  // buttons possibly on screen at once, a shared boolean made BOTH show a
  // spinner the instant either was tapped.
  const [advancingStatus, setAdvancingStatus] = useState<ErrandStatus | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  // Drives the map collapse directly off a drag on the handle bar below,
  // not off the content ScrollView's own scroll position — tying it to
  // scroll meant a short stop list with nothing to actually scroll past
  // rubber-banded straight back to 0 the instant you let go, undoing the
  // collapse before it could ever stick. A dedicated drag tracks the
  // finger 1:1 while moving (so it visibly covers the page as you push up,
  // not just on release) and snaps to whichever side it ends up closer to.
  const mapHeight = useRef(new Animated.Value(ACTIVE_MAP_HEIGHT)).current;
  const collapsedRef = useRef(false);
  const dragStartHeight = useRef(ACTIVE_MAP_HEIGHT);
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
      onPanResponderGrant: () => {
        dragStartHeight.current = collapsedRef.current ? ACTIVE_MAP_MIN_HEIGHT : ACTIVE_MAP_HEIGHT;
        mapHeight.stopAnimation();
      },
      onPanResponderMove: (_, gesture) => {
        // gesture.dy is negative when the finger moves UP (current Y minus
        // start Y), so adding it — not subtracting — is what shrinks the
        // height as you drag up. Had this backwards originally: dragging up
        // was increasing the target height, which immediately clamped at
        // the max and looked like the drag did nothing past that point.
        const next = Math.min(
          ACTIVE_MAP_HEIGHT,
          Math.max(ACTIVE_MAP_MIN_HEIGHT, dragStartHeight.current + gesture.dy),
        );
        mapHeight.setValue(next);
      },
      onPanResponderRelease: (_, gesture) => {
        const current = dragStartHeight.current + gesture.dy;
        const midpoint = (ACTIVE_MAP_HEIGHT + ACTIVE_MAP_MIN_HEIGHT) / 2;
        // A fast flick in either direction wins outright, even from near
        // the start — otherwise a quick small swipe (less travel than the
        // midpoint) would snap back despite a clear, deliberate flick.
        // vy is negative for an upward flick, positive for a downward one.
        const shouldCollapse = gesture.vy < -0.5 ? true : gesture.vy > 0.5 ? false : current < midpoint;
        collapsedRef.current = shouldCollapse;
        Animated.timing(mapHeight, {
          toValue: shouldCollapse ? ACTIVE_MAP_MIN_HEIGHT : ACTIVE_MAP_HEIGHT,
          duration: 200,
          useNativeDriver: false,
        }).start();
      },
    }),
  ).current;
  // scrollToEnd on the code input's own onFocus (below) fired before the
  // keyboard's slide-up animation actually finished, so it scrolled the
  // view to what was about to be the wrong "end" a moment later — the
  // keyboard still covered the input once it settled. Listening for the
  // real keyboardDidShow event (which only fires once the keyboard is
  // actually done animating in) is what makes this reliable. Covers the
  // receipt card's amount field too, not just the handoff code — both sit
  // near the end of this same scroll content.
  //
  // This used to also collapse the map here, same as the drag handle does —
  // reverted: animating the map's height at the same moment
  // KeyboardAvoidingView's own behavior="height" was ALSO resizing things
  // for the keyboard meant two height-affecting layout passes landing at
  // once, which is exactly the flakiness the note below already warns
  // about, and it showed up as a visible flicker on every text field here.
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", () => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => sub.remove();
  }, []);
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
      onError(friendlyErrorMessage(err instanceof Error ? err.message : t("activeJob.updateStatusErrorFallback")));
    } finally {
      setAdvancingStatus(null);
    }
  }

  return (
    <View style={styles.activeContainer}>
      {/* The map's real height animates here — a clipped-but-constant-size
          trick was tried to dodge the native Mapbox view's resize flash,
          but native views don't respect RN's visual clipping for touch
          purposes: the "hidden" portion kept eating taps meant for
          whatever content had scrolled into its old space (that's why the
          Arrived button stopped responding). A brief flash on an
          intentional drag beats a dead button. */}
      <Animated.View style={{ height: mapHeight, overflow: "hidden" }}>
        <RunnerMap myLocation={myLocation} stops={mapStops} />
      </Animated.View>
      {/* A dedicated drag handle, not the content scroll itself, drives the
          collapse — see panResponder above for why. */}
      <View style={styles.dragHandleRow} hitSlop={{ top: 16, bottom: 16 }} {...panResponder.panHandlers}>
        <View style={styles.dragHandle} />
      </View>
      {/* Keyboard avoidance only needs to apply to the scrollable form below
          (the drop-off code TextInput, specifically) — wrapping the map in
          it too used to make the map visibly squash/expand during ordinary
          scrolling, not just when the keyboard was actually open.
          behavior="height" on Android directly resizes its container
          in response to any height-affecting layout pass, and that's
          flaky enough to fire on plain scroll/touch, not just a real
          keyboard event. */}
      <KeyboardAvoidingView style={styles.flexOne} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        ref={scrollRef}
        style={styles.flexOne}
        contentContainerStyle={[styles.activeContent, { paddingBottom: 32 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
      <View style={styles.activeCard}>
        <View style={styles.activeCardTop}>
          <Text style={[styles.jobType, { fontFamily: font("bold") }]}>
            {TYPE_LABEL_KEY[errand.type] ? t(TYPE_LABEL_KEY[errand.type]) : errand.type}
          </Text>
          <View style={[styles.statusBadge, errand.status === "runner_assigned" && styles.statusBadgeAccepted]}>
            <Text
              style={[styles.statusBadgeText, errand.status === "runner_assigned" && styles.statusBadgeTextAccepted]}
            >
              {t(STATUS_LABEL_KEY[errand.status])}
            </Text>
          </View>
        </View>
        {voiceInput(errand) && <VoiceNotePlayer uri={voiceInput(errand)!} />}
        {textInput(errand) && <Text style={styles.jobDescription}>{textInput(errand)}</Text>}
        {errand.maxBudgetEtb && (
          <View style={styles.budgetNoteCard}>
            <Text style={[styles.budgetNoteLabel, { fontFamily: font("bold") }]}>{t("activeJob.budgetNote")}</Text>
            <Text style={styles.budgetNoteText}>{errand.maxBudgetEtb}</Text>
          </View>
        )}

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
            <Text style={[styles.customerName, { fontFamily: font("extrabold") }]} numberOfLines={1}>
              {errand.customer.fullName ?? errand.customer.phone}
            </Text>
            <Text style={[styles.customerSubtext, { fontFamily: font("regular") }]}>{t("activeJob.customer")}</Text>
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

      {/* Sourcing/purchase actions before the stops/Arrived section below —
          for a Find & Buy job, arriving at the drop-off is the LAST thing
          that happens (source the item, get the price approved, buy it,
          head back), so leading with an Arrived button that can't actually
          be completed yet read backwards. ReceiptCard/nextOptions are both
          no-ops (render nothing) for every other errand type, so this
          reorder doesn't change anything for a parcel/service job, where
          confirming the stop genuinely is the first and only action. */}
      <ReceiptCard errand={errand} onChange={onChange} />

      {error && (
        <Text style={styles.errorText} selectable>
          {error}
        </Text>
      )}

      {nextOptions.length > 0 && (
        <View style={styles.nextActions}>
          {nextOptions.map((opt) => (
            <Pressable
              key={opt.status}
              style={[styles.advanceButton, advancingStatus !== null && styles.disabled]}
              onPress={() => advance(opt.status)}
              disabled={advancingStatus !== null}
            >
              {advancingStatus === opt.status ? (
                <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
              ) : (
                <>
                  <Ionicons name={opt.icon} size={16} color={COLORS.white} />
                  <Text style={[styles.advanceButtonText, { fontFamily: font("bold") }]}>{t(opt.labelKey)}</Text>
                </>
              )}
            </Pressable>
          ))}
        </View>
      )}

      <Text style={[styles.sectionLabel, styles.sectionLabelSpaced, { fontFamily: font("bold") }]}>
        {t("activeJob.stops")}
      </Text>
      {sortedStops.map((stop) => (
        <StopCard
          key={stop.id}
          stop={stop}
          kindLabelKey={stopKindLabelKey(stop)}
          kindIndex={stopKindIndex(sortedStops, stop)}
          errandId={errand.id}
          isNext={stop.id === nextStop?.id}
          onVerified={onChange}
          onCodeFocus={() => scrollRef.current?.scrollToEnd({ animated: true })}
        />
      ))}

      {(errand.status === "delivered" || errand.status === "completed") && (
        <Pressable style={styles.finishButton} onPress={onFinish}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.white} />
          <Text style={[styles.finishButtonText, { fontFamily: font("extrabold") }]}>{t("activeJob.finish")}</Text>
        </Pressable>
      )}
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// Only rendered for custom_procurement/forgotten_essentials while sourcing
// (to submit the declared price) or awaiting_customer_approval (to show
// where that approval/payment stands) — see requiresReceiptApproval.
function ReceiptCard({ errand, onChange }: { errand: ActiveErrand; onChange: (e: ActiveErrand) => void }) {
  const { t } = useTranslation();
  const font = useAppFont();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The price is on a physical tag/receipt in front of the runner, in the
  // moment — picking from the gallery only worked if they'd already taken
  // the photo some other way first. A photo-source choice (camera or
  // gallery) instead of always opening the gallery covers the actual case.
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);

  if (!requiresReceiptApproval(errand.type)) return null;
  if (errand.status !== "sourcing" && errand.status !== "awaiting_customer_approval") return null;

  async function takePhoto() {
    setSourcePickerOpen(false);
    setError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError(t("activeJob.cameraPermissionError"));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    setPhotoUri(result.assets[0].uri);
  }

  async function pickFromGallery() {
    setSourcePickerOpen(false);
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(t("activeJob.photoPermissionError"));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (result.canceled || !result.assets[0]) return;
    setPhotoUri(result.assets[0].uri);
  }

  async function submit() {
    const value = Number(amount);
    if (!photoUri || !Number.isFinite(value) || value <= 0) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await submitReceipt(errand.id, photoUri, "image/jpeg", value));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("activeJob.submitReceiptErrorFallback")));
    } finally {
      setBusy(false);
    }
  }

  if (errand.status === "awaiting_customer_approval") {
    const chargeStatus = errand.receipt?.chargeStatus;
    // "held" used to fall through to the same "awaiting approval" copy as
    // chargeStatus being null — showing that text right next to the now-
    // enabled "Mark as Purchased" button, which read as directly
    // contradicting itself (says waiting, but also says go ahead).
    const statusText =
      chargeStatus === "held"
        ? t("activeJob.receiptApproved")
        : chargeStatus === "failed"
          ? t("activeJob.receiptPaymentFailed")
          : chargeStatus === "pending"
            ? t("activeJob.receiptPaymentPending")
            : t("activeJob.receiptAwaitingApproval");
    return (
      <View style={styles.receiptCard}>
        <Text style={[styles.receiptTitle, { fontFamily: font("bold") }]}>{t("activeJob.priceSubmitted")}</Text>
        <Text style={[styles.receiptAmount, { fontFamily: font("extrabold") }]}>
          {errand.receipt?.declaredAmountEtb} ETB
        </Text>
        <Text style={styles.receiptStatusText}>{statusText}</Text>
      </View>
    );
  }

  return (
    <View style={styles.receiptCard}>
      <Text style={[styles.receiptTitle, { fontFamily: font("bold") }]}>{t("activeJob.submitPriceTitle")}</Text>
      <Text style={styles.receiptSubtext}>{t("activeJob.submitPriceSubtext")}</Text>
      <Pressable style={styles.receiptPhotoButton} onPress={() => setSourcePickerOpen(true)}>
        {photoUri ? (
          <>
            <Image source={{ uri: photoUri }} style={styles.receiptPhotoPreview} />
            <View style={styles.receiptPhotoChangeOverlay}>
              <Text style={[styles.receiptPhotoChangeText, { fontFamily: font("bold") }]}>
                {t("activeJob.changePhoto")}
              </Text>
            </View>
            <Pressable
              style={styles.receiptPhotoRemoveButton}
              onPress={(e) => {
                e.stopPropagation();
                setPhotoUri(null);
              }}
              hitSlop={8}
            >
              <Ionicons name="close" size={14} color={COLORS.white} />
            </Pressable>
          </>
        ) : (
          <>
            <Ionicons name="camera-outline" size={20} color={COLORS.navy} />
            <Text style={[styles.receiptPhotoButtonText, { fontFamily: font("semibold") }]}>
              {t("activeJob.addPricePhoto")}
            </Text>
          </>
        )}
      </Pressable>

      <Modal visible={sourcePickerOpen} transparent animationType="fade" onRequestClose={() => setSourcePickerOpen(false)}>
        <Pressable style={styles.sourceModalBackdrop} onPress={() => setSourcePickerOpen(false)}>
          <Pressable style={styles.sourceModalCard} onPress={(e) => e.stopPropagation()}>
            <Pressable style={styles.sourceModalOption} onPress={takePhoto}>
              <Ionicons name="camera" size={20} color={COLORS.navy} />
              <Text style={[styles.sourceModalOptionText, { fontFamily: font("semibold") }]}>
                {t("activeJob.takePhoto")}
              </Text>
            </Pressable>
            <View style={styles.sourceModalDivider} />
            <Pressable style={styles.sourceModalOption} onPress={pickFromGallery}>
              <Ionicons name="images" size={20} color={COLORS.navy} />
              <Text style={[styles.sourceModalOptionText, { fontFamily: font("semibold") }]}>
                {t("activeJob.chooseFromGallery")}
              </Text>
            </Pressable>
            <View style={styles.sourceModalDivider} />
            <Pressable style={styles.sourceModalOption} onPress={() => setSourcePickerOpen(false)}>
              <Text style={[styles.sourceModalCancelText, { fontFamily: font("bold") }]}>{t("common.cancel")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <TextInput
        style={styles.receiptAmountInput}
        placeholder={t("activeJob.declaredAmountPlaceholder")}
        placeholderTextColor="#9AA6B2"
        keyboardType="decimal-pad"
        value={amount}
        onChangeText={setAmount}
      />
      {error && (
        <Text style={styles.stopError} selectable>
          {error}
        </Text>
      )}
      <Pressable
        style={[styles.receiptSubmitButton, (!photoUri || !amount || busy) && styles.disabled]}
        onPress={submit}
        disabled={!photoUri || !amount || busy}
      >
        {busy ? (
          <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
        ) : (
          <Text style={[styles.receiptSubmitButtonText, { fontFamily: font("bold") }]}>
            {t("activeJob.submitPrice")}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

function StopCard({
  stop,
  kindLabelKey,
  kindIndex,
  errandId,
  isNext,
  onVerified,
  onCodeFocus,
}: {
  stop: ActiveErrand["stops"][number];
  kindLabelKey: string;
  kindIndex: number | null;
  errandId: string;
  isNext: boolean;
  onVerified: (e: ActiveErrand) => void;
  onCodeFocus: () => void;
}) {
  const { t } = useTranslation();
  const font = useAppFont();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Gates the code box locally (no reason for it to be typeable before the
  // runner has actually tapped "Arrived") — but the tap itself goes to the
  // backend too, since that's also what tells the customer their envoy has
  // shown up. Previously there was no signal at all between "en route" and
  // the handoff code being verified, which could be a real wait if the
  // runner has to find parking or the right door.
  const [arrived, setArrived] = useState(false);
  const [arriving, setArriving] = useState(false);
  const done = !!stop.completedAt;
  const needsCode = !!stop.handoffCode;

  async function confirmArrived() {
    setArriving(true);
    setError(null);
    try {
      onVerified(await markArrived(errandId, stop.id));
      setArrived(true);
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("activeJob.confirmErrorFallback")));
    } finally {
      setArriving(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      onVerified(await verifyHandoff(errandId, stop.id, code.trim()));
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("activeJob.incorrectCode")));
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
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("activeJob.confirmErrorFallback")));
    } finally {
      setBusy(false);
    }
  }

  const kindLabel = kindIndex != null ? `${t(kindLabelKey)} ${kindIndex}` : t(kindLabelKey);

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
          <View style={styles.stopLabelTextCol}>
            <Text style={[styles.stopKindLabel, { fontFamily: font("extrabold") }]}>{kindLabel}</Text>
            <Text style={[styles.stopLabel, { fontFamily: font("semibold") }]} numberOfLines={2}>
              {stop.label ?? t("activeJob.location")}
            </Text>
          </View>
          {!done && (
            <Pressable style={styles.navigateButton} onPress={() => navigateTo(stop.lat, stop.lng)} hitSlop={6}>
              <Ionicons name="navigate" size={13} color={COLORS.amber} />
              <Text style={[styles.navigateButtonText, { fontFamily: font("bold") }]}>{t("activeJob.navigate")}</Text>
            </Pressable>
          )}
        </View>

        {done ? (
          <View style={styles.stopDoneRow}>
            <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
            <Text style={[styles.stopDoneText, { fontFamily: font("semibold") }]}>{t("activeJob.confirmed")}</Text>
          </View>
        ) : !arrived ? (
          // Applies to every stop now, not just a code-having drop-off — a
          // pickup needs this just as much, so whoever's handing the item
          // over gets told the runner is actually there (same notification
          // either way, see ErrandsService.markArrived) instead of being
          // left guessing until a knock at the door.
          <Pressable style={[styles.confirmButton, arriving && styles.disabled]} onPress={confirmArrived} disabled={arriving}>
            {arriving ? (
              <LoadingDots size={5} colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
            ) : (
              <>
                <Ionicons name="location" size={15} color={COLORS.navy} />
                <Text style={[styles.confirmButtonText, { fontFamily: font("bold") }]}>{t("activeJob.arrived")}</Text>
              </>
            )}
          </Pressable>
        ) : needsCode ? (
          <View style={styles.codeRow}>
            <TextInput
              style={styles.codeInput}
              placeholder={t("activeJob.codePlaceholder")}
              placeholderTextColor="#9AA6B2"
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={setCode}
              onFocus={onCodeFocus}
            />
            <Pressable
              style={[styles.codeButton, (code.length < 6 || busy) && styles.codeButtonDisabled]}
              onPress={verify}
              disabled={code.length < 6 || busy}
            >
              {busy ? (
                <LoadingDots size={5} colors={[COLORS.white, COLORS.white, COLORS.white]} />
              ) : (
                <Text style={[styles.codeButtonText, { fontFamily: font("bold") }]}>{t("activeJob.verify")}</Text>
              )}
            </Pressable>
          </View>
        ) : (
          <Pressable style={[styles.confirmButton, busy && styles.disabled]} onPress={confirmArrival} disabled={busy}>
            {busy ? (
              <LoadingDots size={5} colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={15} color={COLORS.navy} />
                <Text style={[styles.confirmButtonText, { fontFamily: font("bold") }]}>
                  {stop.type === "pickup" ? t("activeJob.confirmPickup") : t("activeJob.confirmArrival")}
                </Text>
              </>
            )}
          </Pressable>
        )}
        {error && (
        <Text style={styles.stopError} selectable>
          {error}
        </Text>
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  errorText: { color: COLORS.red, fontSize: 13, textAlign: "center", padding: 20 },
  receiptCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 20,
    ...SHADOW.card,
  },
  receiptTitle: { color: COLORS.navy, fontSize: 14, marginBottom: 4 },
  receiptSubtext: { color: COLORS.slate, fontSize: 12, lineHeight: 17, marginBottom: 12 },
  receiptAmount: { color: COLORS.amber, fontSize: 18, marginTop: 2 },
  receiptStatusText: { color: COLORS.slate, fontSize: 12.5, marginTop: 6 },
  receiptPhotoButton: {
    height: 90,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 12,
    overflow: "hidden",
  },
  receiptPhotoButtonText: { color: COLORS.navy, fontSize: 12.5 },
  receiptPhotoPreview: { width: "100%", height: "100%" },
  receiptPhotoChangeOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(24,24,24,0.55)",
    paddingVertical: 6,
    alignItems: "center",
  },
  receiptPhotoChangeText: { color: COLORS.white, fontSize: 11.5 },
  receiptPhotoRemoveButton: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(24,24,24,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  sourceModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24,24,24,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  sourceModalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    overflow: "hidden",
  },
  sourceModalOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
  },
  sourceModalOptionText: { color: COLORS.navy, fontSize: 14.5 },
  sourceModalCancelText: { color: COLORS.slate, fontSize: 14.5 },
  sourceModalDivider: { height: 1, backgroundColor: COLORS.border },
  receiptAmountInput: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.navy,
    marginBottom: 12,
  },
  receiptSubmitButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    alignItems: "center",
  },
  receiptSubmitButtonText: { color: COLORS.white, fontSize: 14 },
  jobType: { color: COLORS.navy, fontSize: 14.5, fontFamily: FONT.bold },
  jobDescription: { color: COLORS.slate, fontSize: 12.5, marginBottom: 10 },
  budgetNoteCard: {
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADIUS.md,
    padding: 10,
    marginBottom: 10,
  },
  budgetNoteLabel: { color: COLORS.navy, fontSize: 10.5, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 3 },
  budgetNoteText: { color: COLORS.navy, fontSize: 12.5, lineHeight: 17 },
  disabled: { opacity: 0.5 },
  activeContainer: { flex: 1 },
  dragHandleRow: {
    backgroundColor: COLORS.bg,
    alignItems: "center",
    paddingVertical: 14,
  },
  dragHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.border,
  },
  activeContent: { padding: 20, paddingTop: 14, paddingBottom: 32 },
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
  statusBadgeAccepted: { backgroundColor: "rgba(22,163,74,0.12)" },
  statusBadgeTextAccepted: { color: COLORS.green, fontFamily: FONT.extrabold, fontStyle: "italic" },
  customerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  customerAvatar: { width: 52, height: 52, borderRadius: 26 },
  customerAvatarFallback: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  customerAvatarInitial: { color: COLORS.amber, fontSize: 19, fontFamily: FONT.extrabold },
  customerTextCol: { flex: 1, minWidth: 0 },
  customerName: { color: COLORS.navy, fontSize: 16.5, fontFamily: FONT.extrabold },
  customerSubtext: { color: COLORS.slate, fontSize: 12, marginTop: 1 },
  contactButtons: { flexDirection: "row", gap: 8, flexShrink: 0 },
  contactButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
  sectionLabelSpaced: { marginTop: 6 },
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
  stopLabelTextCol: { flex: 1 },
  stopKindLabel: {
    color: COLORS.amber,
    fontSize: 10.5,
    fontFamily: FONT.extrabold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  stopLabel: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.semibold },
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
  finishButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.green,
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    marginTop: 6,
    ...SHADOW.heavy,
  },
  finishButtonText: { color: COLORS.white, fontSize: 15.5, fontFamily: FONT.extrabold },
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
