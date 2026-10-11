import { COLORS, RADIUS, SHADOW, FONT } from "../../lib/theme";
import { useEffect, useState, type ReactNode } from "react";
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import {
  ErrandType,
  PILLARS,
  StopKind,
  createErrand,
  retryErrandPayment,
  uploadVoiceNote,
} from "../../lib/errands";
import { listAddresses, SavedAddress } from "../../lib/addresses";
import { LocationSearchModal, PickedLocation } from "../../components/LocationSearchModal";
import { CartIcon } from "../../components/icons/CartIcon";
import { LoadingDots } from "../../components/LoadingDots";
import { ScreenHeader } from "../../components/ScreenHeader";
import { useFadeIn } from "../../hooks/useFadeIn";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

// PILLARS (lib/errands.ts) stores plain English text for word/tagline/label/
// hint/prompt — that data structure isn't touched here (option.label is
// still what selectedLabel state and React keys use for identity), so
// translated display text is looked up by that same English text instead.
// A miss (some future PILLARS option with no entry here) just falls back
// to the English string itself, never a blank or a raw key.
const OPTION_KEY: Record<string, string> = {
  "Queue Holding": "queueHolding",
  "Document Copy & Delivery": "documentService",
  "Shoe Polishing": "shoePolishing",
  "Other Task": "otherTask",
  "Unlisted Market Item": "unlistedMarketItem",
  "Informal Shop or Pharmacy": "informalShop",
  "Buy Gifts & Deliver": "buyGifts",
  Other: "otherFind",
  "Send a Parcel": "sendParcel",
  "Forgotten Item": "forgottenItem",
};
const PROMPT_KEY: Record<string, string> = {
  "Where should we queue?": "queueWhere",
  "Pick up documents from": "docPickup",
  "Deliver copies to": "docDeliver",
  "Pick up shoes from": "shoesPickup",
  "Deliver back to": "shoesDeliver",
  "Starting location": "otherTaskStart",
  "Buy from (leave blank if you don't mind where)": "buyFrom",
  "Deliver to": "deliverTo",
  "Pick up from": "pickUpFrom",
  "Item is at": "itemIsAt",
};

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// The attached-voice-note chip shown under the textarea once recording
// stops — tap to preview it before submitting, tap the × to re-record.
function VoiceNoteChip({ uri, onRemove }: { uri: string; onRemove: () => void }) {
  const { t } = useTranslation();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  async function toggle() {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05)) {
      await player.seekTo(0);
    }
    player.play();
  }

  return (
    <View style={styles.voiceChip}>
      <Pressable style={styles.voiceChipPlay} onPress={toggle} hitSlop={8}>
        <Ionicons name={status.playing ? "pause" : "play"} size={13} color={COLORS.white} />
      </Pressable>
      <Text style={styles.voiceChipText}>
        {t("newErrand.voiceNoteAttached", { duration: formatDuration(status.duration) })}
      </Text>
      <Pressable onPress={onRemove} hitSlop={8}>
        <Ionicons name="close-circle" size={18} color="#C7CDD3" />
      </Pressable>
    </View>
  );
}

function SectionLabel({
  icon,
  size = 13,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  size?: number;
  children: ReactNode;
}) {
  return (
    <View style={styles.sectionLabelRow}>
      <Ionicons name={icon} size={size} color={COLORS.amber} />
      <Text style={styles.label}>{children}</Text>
    </View>
  );
}

type TripType = "one_way" | "round" | "multi_stop";
const TRIP_TYPES: { key: TripType; labelKey: string }[] = [
  { key: "one_way", labelKey: "newErrand.oneWay" },
  { key: "round", labelKey: "newErrand.roundTrip" },
  { key: "multi_stop", labelKey: "newErrand.multiStop" },
];

interface StopState {
  kind: StopKind;
  lat: number | null;
  lng: number | null;
  label: string;
  query: string;
  // Which of selectedOption.stops this represents, if any — undefined for a
  // customer-added extra. Tracked explicitly rather than inferred from array
  // position, since extras now insert in the middle (see addStop) instead of
  // only ever at the end.
  specIndex?: number;
  // Round Trip's auto-added mirror-of-pickup closing leg — also has no spec
  // of its own, but unlike an extra it's never removable and always sorts
  // last.
  isAutoReturn?: boolean;
}

function emptyStop(kind: StopKind, specIndex?: number): StopState {
  return { kind, lat: null, lng: null, label: "", query: "", specIndex };
}

export default function NewErrandScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ pillar?: string; type?: ErrandType; query?: string }>();

  const pillar = PILLARS.find((p) => p.key === params.pillar) ?? PILLARS.find((p) => p.key === "find")!;
  const initialOption =
    pillar.options.find((o) => o.type === params.type) ?? pillar.options[0];

  const [selectedLabel, setSelectedLabel] = useState(initialOption.label);
  const selectedOption = pillar.options.find((o) => o.label === selectedLabel) ?? initialOption;

  const [description, setDescription] = useState(params.query ?? "");
  const [stops, setStops] = useState<StopState[]>(() =>
    initialOption.stops.map((s, i) => emptyStop(s.kind, i)),
  );
  const [tripType, setTripType] = useState<TripType>("one_way");
  const [pickingIndex, setPickingIndex] = useState<number | null>(null);
  const [pickingInitialCenter, setPickingInitialCenter] = useState<PickedLocation | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);

  useEffect(() => {
    listAddresses()
      .then(setSavedAddresses)
      .catch(() => {
        // Quick-select is a convenience — silently skip it if this fails.
      });
  }, []);
  const [maxBudgetEtb, setMaxBudgetEtb] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once a checkout attempt fails — a retry reuses this SAME errand
  // instead of calling createErrand() again, which used to leave the failed
  // attempt behind and could end up with two live orders if a later retry
  // succeeded. Cleared on any form edit, since the backend would reject a
  // retry once the form no longer matches what was actually created.
  const [failedErrandId, setFailedErrandId] = useState<string | null>(null);

  // The locally-recorded voice note, if any — an alternative to typing in
  // the textarea below rather than a supplement, so either one alone
  // satisfies canSubmit. Uploaded only once the form is actually submitted,
  // not at record time, so cancelling the form never leaves an orphaned
  // upload with nothing referencing it.
  const [voiceNoteUri, setVoiceNoteUri] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);

  // A retry only makes sense while the form still matches what was actually
  // created — any edit after a failure means the next submit has to be a
  // fresh createErrand() instead.
  useEffect(() => {
    setFailedErrandId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [description, stops, tripType, maxBudgetEtb, voiceNoteUri]);
  const [descFocused, setDescFocused] = useState(false);
  const [budgetFocused, setBudgetFocused] = useState(false);
  const bannerAnim = useFadeIn(0);

  async function startRecording() {
    setVoiceError(null);
    try {
      const status = await requestRecordingPermissionsAsync();
      if (!status.granted) {
        setVoiceError(t("newErrand.microphonePermissionError"));
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      setVoiceError(friendlyErrorMessage(err instanceof Error ? err.message : t("newErrand.startRecordingErrorFallback")));
    }
  }

  async function stopRecording() {
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri || (recorderState.durationMillis ?? 0) < 500) return;
      setVoiceNoteUri(uri);
    } catch (err) {
      setVoiceError(friendlyErrorMessage(err instanceof Error ? err.message : t("newErrand.startRecordingErrorFallback")));
    }
  }
  const bodyAnim = useFadeIn(90);

  const requiredCount = selectedOption.stops.length;

  // Each option has its own fixed set of required stops (a pickup + dropoff
  // for Shoe Polishing, a single drop-off for a "buy it for me" request,
  // etc.) — switching options starts the stop list over from that shape.
  useEffect(() => {
    setStops(selectedOption.stops.map((s, i) => emptyStop(s.kind, i)));
    setPickingIndex(null);
    setTripType("one_way");
  }, [selectedOption]);

  // Round Trip's return stop always mirrors the pickup — it's not something
  // the customer edits directly, so keep it in sync whenever the pickup
  // changes instead of letting it go stale. Found by isAutoReturn rather
  // than a fixed index, since extra stops (see addStop) can now sit before
  // it in the array.
  useEffect(() => {
    if (tripType !== "round") return;
    const pickup = stops[0];
    if (!pickup) return;
    setStops((prev) => {
      const returnIndex = prev.findIndex((s) => s.isAutoReturn);
      if (returnIndex === -1) return prev;
      const returnStop = prev[returnIndex];
      if (returnStop.lat === pickup.lat && returnStop.lng === pickup.lng) return prev;
      return prev.map((s, i) =>
        i === returnIndex
          ? {
              ...s,
              lat: pickup.lat,
              lng: pickup.lng,
              label: pickup.label ? t("newErrand.returnToLabel", { label: pickup.label }) : "",
            }
          : s,
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripType, stops[0]?.lat, stops[0]?.lng, stops[0]?.label]);

  function handleTripTypeChange(next: TripType) {
    setTripType(next);
    setStops((prev) => {
      // Extras are dropped when the trip type changes — same as before,
      // just filtered by identity now instead of by array slice, since an
      // extra's position is no longer guaranteed to be at the end.
      const base = prev.filter((s) => s.specIndex != null);
      if (next === "round") {
        const pickup = base[0];
        return [
          ...base,
          {
            kind: "dropoff",
            lat: pickup?.lat ?? null,
            lng: pickup?.lng ?? null,
            label: pickup?.label ? t("newErrand.returnToLabel", { label: pickup.label }) : "",
            query: "",
            isAutoReturn: true,
          },
        ];
      }
      return base;
    });
  }

  const canSubmit =
    (description.trim().length > 0 || voiceNoteUri != null) &&
    !loading &&
    stops.every((s) => {
      const optional = s.specIndex != null && selectedOption.stops[s.specIndex]?.optional === true;
      return optional || (s.lat != null && s.lng != null);
    });

  function updateStop(index: number, patch: Partial<StopState>) {
    setStops((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function openSearchFor(index: number) {
    setPickingInitialCenter(null);
    setPickingIndex(index);
  }

  function openAdjustFor(index: number) {
    const stop = stops[index];
    setPickingInitialCenter(stop.lat != null ? { lat: stop.lat, lng: stop.lng!, label: stop.label } : null);
    setPickingIndex(index);
  }

  function onLocationPicked(result: PickedLocation) {
    if (pickingIndex != null) {
      updateStop(pickingIndex, { lat: result.lat, lng: result.lng, label: result.label, query: result.label });
    }
    setPickingIndex(null);
  }

  // The option's own final destination (the required "Deliver to") always
  // stays the last real stop before Round Trip's auto-return leg — new
  // stops insert right before it, as waypoints on the way there, found by
  // identity (specIndex) rather than array position since earlier extras
  // may already sit before it. An option with nothing to deliver to (e.g.
  // Queue Holding's single freeform location) just appends normally.
  function addStop() {
    setStops((prev) => {
      const newStop = emptyStop("dropoff");
      const finalIndex = prev.findIndex(
        (s) => s.specIndex === requiredCount - 1 && s.kind === "dropoff",
      );
      if (finalIndex === -1) return [...prev, newStop];
      return [...prev.slice(0, finalIndex), newStop, ...prev.slice(finalIndex)];
    });
  }

  function removeStop(index: number) {
    setStops((prev) => prev.filter((_, i) => i !== index));
  }

  // For an optional spec stop (e.g. "Buy from") — resets it back to blank
  // rather than deleting the array entry, since its position/specIndex is
  // part of the fixed shape the backend expects for this errand type.
  function clearStop(index: number) {
    updateStop(index, { lat: null, lng: null, label: "", query: "" });
  }

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      // A retry after a failed attempt reuses that same errand instead of
      // creating a new one — see the failedErrandId effect above. Its
      // inputs are already set from the original attempt, so there's
      // nothing to (re-)upload here in that case.
      let errand;
      if (failedErrandId) {
        errand = await retryErrandPayment(failedErrandId);
      } else {
        const inputs: { kind: "text" | "voice_note"; content: string }[] = [];
        if (description.trim()) inputs.push({ kind: "text", content: description.trim() });
        if (voiceNoteUri) {
          const { url } = await uploadVoiceNote(voiceNoteUri, "audio/m4a");
          inputs.push({ kind: "voice_note", content: url });
        }
        errand = await createErrand({
          type: selectedOption.type,
          inputs,
          stops: stops
            .filter((s) => s.lat != null && s.lng != null)
            .map((stop, i) => ({
              order: i + 1,
              type: stop.kind,
              lat: stop.lat!,
              lng: stop.lng!,
              label: stop.label,
            })),
          maxBudgetEtb: maxBudgetEtb.trim() ? maxBudgetEtb.trim() : undefined,
        });
      }
      // The errand exists but stays invisible to runners until payment
      // actually completes — see ErrandsService.create. A sufficient wallet
      // balance settles it immediately server-side (status "held", no
      // checkout needed); otherwise there's a real Chapa checkout to open.
      // If payment couldn't even be initialized, the errand is stuck with no
      // way to pay for it — surface that now rather than silently sending
      // the customer to a "Finding an Envoy" screen that will never find
      // anyone. Keep its id around so the NEXT tap retries it instead of
      // creating yet another duplicate.
      if (errand.escrow?.status === "failed") {
        setFailedErrandId(errand.id);
        setError(t("newErrand.paymentInitErrorFallback"));
        return;
      }
      setFailedErrandId(null);
      // Always shown — even when the wallet covered it instantly and
      // there's no Chapa checkout to open, the customer should still see
      // what happened to their money (that screen shows "Paid from
      // wallet" rather than silently landing on Home with zero
      // confirmation that anything was actually charged).
      router.replace({ pathname: "/payment-review/[id]" as never, params: { id: errand.id } });
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("business.genericError")));
    } finally {
      setLoading(false);
    }
  }

  // Every option's location list can take an extra stop, regardless of
  // which trip type is selected for options that also offer that selector.
  const showAddStop = true;

  const pillarWord = t(`pillars.${pillar.key}.word`, pillar.word);
  const pillarTagline = t(`pillars.${pillar.key}.tagline`, pillar.tagline);
  function translatedOptionLabel(label: string): string {
    const key = OPTION_KEY[label];
    return key ? t(`pillars.options.${key}.label`, label) : label;
  }
  function translatedOptionHint(hint: string, label: string): string {
    const key = OPTION_KEY[label];
    return key ? t(`pillars.options.${key}.hint`, hint) : hint;
  }
  function translatedPrompt(prompt: string): string {
    const key = PROMPT_KEY[prompt];
    return key ? t(`pillars.prompts.${key}`, prompt) : prompt;
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={`Dai ${pillarWord}`} fallbackHref="/" />

      <KeyboardAvoidingView style={styles.scrollArea} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.glowAmber} pointerEvents="none" />
        <View style={styles.glowNavy} pointerEvents="none" />

        <Animated.View style={[styles.bannerWrap, bannerAnim]}>
          <View style={styles.banner}>
            {pillar.bannerImage ? (
              <Image source={pillar.bannerImage} style={styles.bannerImage} resizeMode="cover" />
            ) : (
              <View style={styles.bannerFallback}>
                <Ionicons name={pillar.icon} size={26} color={COLORS.amber} />
              </View>
            )}
            <LinearGradient
              colors={["transparent", "rgba(24,24,24,0.32)", "rgba(24,24,24,0.92)"]}
              locations={[0, 0.5, 1]}
              style={styles.bannerOverlay}
            >
              <Text style={[styles.bannerWord, { fontFamily: font("extrabold") }]}>Dai {pillarWord}</Text>
              <Text style={[styles.bannerTagline, { fontFamily: font("semibold") }]}>{pillarTagline}</Text>
            </LinearGradient>
          </View>
        </Animated.View>

        <Animated.View style={bodyAnim}>
          {pillar.options.length > 1 && (
            <>
              <SectionLabel icon="list-outline">
                {t("newErrand.whatKindOf", { word: pillarWord.toLowerCase() })}
              </SectionLabel>
              <View style={styles.optionList}>
                {pillar.options.map((option, i) => {
                  const active = option.label === selectedOption.label;
                  return (
                    <Pressable
                      key={option.label}
                      onPress={() => setSelectedLabel(option.label)}
                      style={({ pressed }) => [
                        styles.optionRow,
                        i === pillar.options.length - 1 && styles.optionRowLast,
                        active && styles.optionRowActive,
                        pressed && styles.pressedDim,
                      ]}
                    >
                      {option.image ? (
                        <Image source={option.image} style={styles.optionThumb} resizeMode="cover" />
                      ) : (
                        <View
                          style={[
                            styles.optionThumbFallback,
                            option.fallback === "cart" && styles.optionThumbMilky,
                          ]}
                        >
                          {option.fallback === "dots" ? (
                            <Ionicons name="ellipsis-horizontal" size={24} color={COLORS.amber} />
                          ) : option.fallback === "cart" ? (
                            <CartIcon size={24} bodyColor={COLORS.navy} wheelColor={COLORS.amber} />
                          ) : (
                            <Ionicons name={pillar.icon} size={20} color={COLORS.amber} />
                          )}
                        </View>
                      )}
                      <View style={styles.optionTextCol}>
                        <Text
                          style={[
                            styles.optionLabel,
                            active && styles.optionLabelActive,
                            { fontFamily: font(active ? "bold" : "semibold") },
                          ]}
                        >
                          {translatedOptionLabel(option.label)}
                        </Text>
                        <Text style={[styles.optionHint, { fontFamily: font("regular") }]} numberOfLines={1}>
                          {translatedOptionHint(option.hint, option.label)}
                        </Text>
                      </View>
                      <Ionicons
                        name={active ? "radio-button-on" : "radio-button-off"}
                        size={20}
                        color={active ? COLORS.amber : "#C7CDD3"}
                        style={styles.optionRadio}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <SectionLabel icon="chatbubble-ellipses-outline" size={17}>
            {t("newErrand.tellUsWhatYouNeed")}
          </SectionLabel>
          <View style={styles.descriptionRow}>
            <TextInput
              style={[styles.textArea, styles.textAreaWithMic, descFocused && styles.inputFocused, { fontFamily: font("regular") }]}
              placeholderTextColor="#9AA6B2"
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
              onFocus={() => setDescFocused(true)}
              onBlur={() => setDescFocused(false)}
            />
            <Pressable
              style={[styles.micButton, recorderState.isRecording && styles.micButtonRecording]}
              onPress={recorderState.isRecording ? stopRecording : startRecording}
              hitSlop={8}
            >
              <Ionicons name={recorderState.isRecording ? "stop" : "mic"} size={18} color={COLORS.white} />
            </Pressable>
          </View>

          {recorderState.isRecording && (
            <View style={styles.recordingRow}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText}>
                {t("newErrand.recording", { time: formatDuration((recorderState.durationMillis ?? 0) / 1000) })}
              </Text>
            </View>
          )}
          {!recorderState.isRecording && voiceNoteUri && (
            <VoiceNoteChip uri={voiceNoteUri} onRemove={() => setVoiceNoteUri(null)} />
          )}
          {voiceError && <Text style={styles.voiceErrorText}>{voiceError}</Text>}

          {selectedOption.supportsTripTypes && (
            <>
              <SectionLabel icon="swap-horizontal-outline">{t("newErrand.tripType")}</SectionLabel>
              <View style={styles.tripTypeRow}>
                {TRIP_TYPES.map((tripTypeOption) => {
                  const active = tripType === tripTypeOption.key;
                  return (
                    <Pressable
                      key={tripTypeOption.key}
                      style={({ pressed }) => [
                        styles.tripTypeButton,
                        active && styles.tripTypeButtonActive,
                        pressed && styles.pressedDim,
                      ]}
                      onPress={() => handleTripTypeChange(tripTypeOption.key)}
                    >
                      <Text
                        style={[
                          styles.tripTypeText,
                          active && styles.tripTypeTextActive,
                          { fontFamily: font("bold") },
                        ]}
                      >
                        {t(tripTypeOption.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <SectionLabel icon="location-outline" size={17}>
            {requiredCount > 1 || stops.length > requiredCount ? t("newErrand.locations") : t("newErrand.location")}
          </SectionLabel>
          <View style={styles.stopList}>
          {(() => {
            // Each stop now carries its own identity (specIndex / isAutoReturn
            // — see StopState) instead of that being inferred from array
            // position, since extras insert in the middle (see addStop), not
            // only ever at the end.
            return stops.map((stop, index) => {
              const isAutoReturnStop = stop.isAutoReturn === true;
              const spec = stop.specIndex != null ? selectedOption.stops[stop.specIndex] : undefined;
              const prompt = spec?.prompt
                ? translatedPrompt(spec.prompt)
                : isAutoReturnStop
                  ? t("newErrand.returnToPickup")
                  : t("newErrand.additionalStop");
              const isSet = stop.lat != null;
              // A true extra (added via "Add another stop") can be removed
              // outright. A spec stop that's merely optional — "Buy from",
              // which can already be left blank — isn't removable the same
              // way (deleting it would break the fixed pickup/dropoff shape
              // the backend expects), but once the customer has actually
              // set a location there, they need some way back to blank
              // besides re-opening the picker and cancelling out of it.
              const removable = stop.specIndex == null && !isAutoReturnStop;
              const clearable = !removable && spec?.optional === true && isSet;

            return (
              <View key={index} style={styles.stopCardWrap}>
                <View style={styles.stopCardInner}>
                  <View
                    style={[
                      styles.stopAccentBar,
                      { backgroundColor: stop.kind === "dropoff" ? COLORS.amber : COLORS.navy },
                    ]}
                  />
                  <View style={styles.stopCardBody}>
                    <View style={styles.stopHeaderRow}>
                      <View
                        style={[
                          styles.stopBadge,
                          { backgroundColor: stop.kind === "dropoff" ? COLORS.amber : COLORS.navy },
                        ]}
                      >
                        <Text style={styles.stopBadgeText}>{index + 1}</Text>
                      </View>
                      <Text style={[styles.stopPrompt, { fontFamily: font("bold") }]}>{prompt}</Text>
                      {(removable || clearable) && (
                        <Pressable
                          style={styles.removeStopButton}
                          onPress={() => (removable ? removeStop(index) : clearStop(index))}
                          hitSlop={8}
                        >
                          <Ionicons name="close" size={14} color={COLORS.red} />
                          <Text style={[styles.removeStopButtonText, { fontFamily: font("bold") }]}>
                            {t("newErrand.remove")}
                          </Text>
                        </Pressable>
                      )}
                    </View>

                    {isAutoReturnStop ? (
                      <View style={styles.resolvedRow}>
                        <Ionicons name="repeat" size={14} color={COLORS.amber} />
                        <Text style={[styles.resolvedText, { fontFamily: font("semibold") }]} numberOfLines={2}>
                          {stop.label || t("newErrand.setPickupFirst")}
                        </Text>
                      </View>
                    ) : isSet ? (
                      <>
                        <View style={styles.resolvedRow}>
                          <Ionicons name="location" size={14} color={COLORS.amber} />
                          <Text style={[styles.resolvedText, { fontFamily: font("semibold") }]} numberOfLines={2}>
                            {stop.label}
                          </Text>
                        </View>
                        <View style={styles.stopActionsRow}>
                          <Pressable onPress={() => openSearchFor(index)}>
                            <Text style={[styles.stopActionText, { fontFamily: font("bold") }]}>
                              {t("newErrand.change")}
                            </Text>
                          </Pressable>
                          <Pressable onPress={() => openAdjustFor(index)}>
                            <Text style={[styles.stopActionText, { fontFamily: font("bold") }]}>
                              {t("newErrand.adjustPin")}
                            </Text>
                          </Pressable>
                        </View>
                      </>
                    ) : (
                      <Pressable style={styles.searchTrigger} onPress={() => openSearchFor(index)}>
                        <Ionicons name="search" size={16} color={COLORS.slate} />
                        <Text style={[styles.searchTriggerText, { fontFamily: font("regular") }]}>
                          {t("newErrand.searchAnAddress")}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            );
            });
          })()}

          {showAddStop && (
            <Pressable style={styles.addStopButton} onPress={addStop}>
              <Ionicons name="add-circle-outline" size={18} color={COLORS.amber} />
              <Text style={[styles.addStopButtonText, { fontFamily: font("bold") }]}>
                {t("newErrand.addAnotherStop")}
              </Text>
            </Pressable>
          )}
        </View>

          {pillar.key !== "send" && (
            <>
              <SectionLabel icon="logo-usd">{t("newErrand.maxBudget")}</SectionLabel>
              <TextInput
                style={[
                  styles.input,
                  styles.budgetTextArea,
                  budgetFocused && styles.inputFocused,
                  { fontFamily: font("regular") },
                ]}
                placeholder={t("newErrand.maxBudgetPlaceholder")}
                placeholderTextColor="#9AA6B2"
                multiline
                textAlignVertical="top"
                value={maxBudgetEtb}
                onChangeText={setMaxBudgetEtb}
                onFocus={() => setBudgetFocused(true)}
                onBlur={() => setBudgetFocused(false)}
              />
            </>
          )}

          {error && <Text style={styles.error}>{error}</Text>}
        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>

      <View style={[styles.footer, { paddingBottom: 20 + insets.bottom }]}>
        <Pressable onPress={submit} disabled={!canSubmit} style={({ pressed }) => pressed && styles.pressedDim}>
          <LinearGradient
            colors={!canSubmit ? [COLORS.border, COLORS.border] : [COLORS.amber, "#E64A00"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.submitButton}
          >
            {loading ? (
              <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
            ) : (
              <Text
                style={[
                  styles.submitButtonText,
                  !canSubmit && styles.submitButtonTextDisabled,
                  { fontFamily: font("bold") },
                ]}
              >
                {t("newErrand.confirmAndRequest")}
              </Text>
            )}
          </LinearGradient>
        </Pressable>
      </View>

      <LocationSearchModal
        visible={pickingIndex != null}
        prompt={
          pickingIndex != null
            ? selectedOption.stops[pickingIndex]
              ? translatedPrompt(selectedOption.stops[pickingIndex]!.prompt)
              : t("newErrand.additionalStop")
            : ""
        }
        initialCenter={pickingInitialCenter}
        savedAddresses={savedAddresses}
        onCancel={() => setPickingIndex(null)}
        onConfirm={onLocationPicked}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scrollArea: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 60 },
  glowAmber: {
    position: "absolute",
    top: -30,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: COLORS.amber,
    opacity: 0.08,
  },
  glowNavy: {
    position: "absolute",
    top: 70,
    left: -55,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: COLORS.navy,
    opacity: 0.05,
  },
  bannerWrap: {
    borderRadius: 20,
    marginBottom: 22,
    ...SHADOW.heavy,
  },
  banner: {
    height: 168,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: COLORS.white,
  },
  bannerImage: { width: "100%", height: "100%" },
  bannerFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.amberSoft,
  },
  bannerOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 18,
    paddingTop: 34,
    paddingBottom: 16,
  },
  bannerWord: { color: COLORS.white, fontSize: 19, fontFamily: FONT.extrabold, letterSpacing: 0.2 },
  bannerTagline: { color: "rgba(255,255,255,0.85)", fontSize: 12.5, fontFamily: FONT.semibold, marginTop: 3 },
  sectionLabelRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10, marginTop: 6 },
  label: {
    color: COLORS.slate,
    fontSize: 11,
    fontFamily: FONT.bold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  pressedDim: { opacity: 0.7 },
  optionList: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    marginBottom: 20,
    ...SHADOW.card,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  optionRowLast: { borderBottomWidth: 0 },
  optionRowActive: {
    backgroundColor: COLORS.navySoft,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.amber,
    borderBottomWidth: 0,
    paddingLeft: 13,
  },
  optionThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexShrink: 0,
  },
  optionThumbFallback: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  optionThumbMilky: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  optionTextCol: { flex: 1 },
  optionLabel: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.semibold },
  optionLabelActive: { fontFamily: FONT.bold },
  optionHint: { color: COLORS.slate, fontSize: 11.5, marginTop: 2 },
  optionRadio: { flexShrink: 0 },
  textArea: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 15.5,
    color: COLORS.navy,
    textAlignVertical: "top",
    minHeight: 90,
    marginBottom: 4,
  },
  inputFocused: { borderColor: COLORS.amber, borderWidth: 1.5 },
  descriptionRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginBottom: 4 },
  textAreaWithMic: { flex: 1, marginBottom: 0 },
  micButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  micButtonRecording: { backgroundColor: "#DC2626" },
  recordingRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, marginBottom: 4 },
  recordingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#DC2626" },
  recordingText: { color: COLORS.slate, fontSize: 12.5 },
  voiceErrorText: { color: "#DC2626", fontSize: 12, marginTop: 6 },
  voiceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 8,
    marginBottom: 4,
  },
  voiceChipPlay: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  voiceChipText: { flex: 1, color: COLORS.navy, fontSize: 12.5 },
  tripTypeRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
  tripTypeButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tripTypeButtonActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  tripTypeText: { color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.bold },
  tripTypeTextActive: { color: COLORS.white },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 13,
    color: COLORS.navy,
    marginBottom: 4,
  },
  budgetTextArea: { minHeight: 80, paddingTop: 14, fontSize: 13, color: COLORS.navy },
  stopList: { gap: 14, marginBottom: 10 },
  stopCardWrap: { borderRadius: RADIUS.lg, ...SHADOW.card },
  stopCardInner: { backgroundColor: COLORS.white, borderRadius: RADIUS.lg, overflow: "hidden" },
  stopAccentBar: { height: 4, width: "100%" },
  stopCardBody: { padding: 14, gap: 10 },
  stopHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stopBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stopBadgeText: { color: COLORS.white, fontSize: 11, fontFamily: FONT.extrabold },
  stopPrompt: { flex: 1, color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.bold },
  removeStopButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: "rgba(220,38,38,0.08)",
  },
  removeStopButtonText: { color: COLORS.red, fontSize: 11.5 },
  resolvedRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "rgba(242,43,29,0.06)",
    borderRadius: 10,
    padding: 8,
  },
  resolvedText: { flex: 1, color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.semibold },
  stopActionsRow: { flexDirection: "row", gap: 18 },
  stopActionText: { color: COLORS.amber, fontSize: 12, fontFamily: FONT.bold },
  searchTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  searchTriggerText: { color: COLORS.slate, fontSize: 13 },
  addStopButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1.5,
    borderColor: "rgba(242,43,29,0.35)",
    borderStyle: "dashed",
    borderRadius: 14,
    paddingVertical: 12,
  },
  addStopButtonText: { color: COLORS.amber, fontSize: 13, fontFamily: FONT.bold },
  error: { color: COLORS.red, fontSize: 12, marginTop: 10 },
  footer: {
    padding: 20,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  submitButton: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  submitButtonText: { color: COLORS.white, fontSize: 14, fontFamily: FONT.bold },
  submitButtonTextDisabled: { color: COLORS.muted },
});
