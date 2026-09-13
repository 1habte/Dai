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
import { ErrandType, PILLARS, StopKind, createErrand } from "../../lib/errands";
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
}

function emptyStop(kind: StopKind): StopState {
  return { kind, lat: null, lng: null, label: "", query: "" };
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
  const [stops, setStops] = useState<StopState[]>(() => initialOption.stops.map((s) => emptyStop(s.kind)));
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
  const [descFocused, setDescFocused] = useState(false);
  const [budgetFocused, setBudgetFocused] = useState(false);
  const bannerAnim = useFadeIn(0);
  const bodyAnim = useFadeIn(90);

  const requiredCount = selectedOption.stops.length;

  // Each option has its own fixed set of required stops (a pickup + dropoff
  // for Shoe Polishing, a single drop-off for a "buy it for me" request,
  // etc.) — switching options starts the stop list over from that shape.
  useEffect(() => {
    setStops(selectedOption.stops.map((s) => emptyStop(s.kind)));
    setPickingIndex(null);
    setTripType("one_way");
  }, [selectedOption]);

  // Round Trip's return stop always mirrors the pickup — it's not something
  // the customer edits directly, so keep it in sync whenever the pickup
  // changes instead of letting it go stale.
  useEffect(() => {
    if (tripType !== "round") return;
    const pickup = stops[0];
    if (!pickup) return;
    setStops((prev) => {
      if (prev.length < requiredCount + 1) return prev;
      const returnStop = prev[requiredCount];
      if (returnStop.lat === pickup.lat && returnStop.lng === pickup.lng) return prev;
      return prev.map((s, i) =>
        i === requiredCount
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
      const base = prev.slice(0, requiredCount);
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
          },
        ];
      }
      return base;
    });
  }

  const canSubmit =
    description.trim().length > 0 &&
    !loading &&
    stops.every((s, i) => selectedOption.stops[i]?.optional === true || (s.lat != null && s.lng != null));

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

  // A trailing dropoff (the required "Deliver to", or Round Trip's
  // auto-return) always represents the final destination — new stops slot
  // in immediately before it instead of after, so it stays last no matter
  // how many get added. An option with nothing trailing (e.g. Queue
  // Holding's single freeform location) just appends normally.
  function addStop() {
    setStops((prev) => {
      const newStop = emptyStop("dropoff");
      if (prev.length > 0 && prev[prev.length - 1].kind === "dropoff") {
        return [...prev.slice(0, -1), newStop, prev[prev.length - 1]];
      }
      return [...prev, newStop];
    });
  }

  function removeStop(index: number) {
    setStops((prev) => prev.filter((_, i) => i !== index));
  }

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const effectiveStops = stops.filter((s) => s.lat != null && s.lng != null);
      const errand = await createErrand({
        type: selectedOption.type,
        inputs: [{ kind: "text", content: description.trim() }],
        stops: effectiveStops.map((stop, i) => ({
          order: i + 1,
          type: stop.kind,
          lat: stop.lat!,
          lng: stop.lng!,
          label: stop.label,
        })),
        maxBudgetEtb: maxBudgetEtb ? Number(maxBudgetEtb) : undefined,
      });
      // Home itself now shows the live "finding an envoy" / envoy-found
      // state for whatever's active — there's no separate confirmation
      // screen to land on anymore.
      router.replace("/");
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

      <KeyboardAvoidingView style={styles.scrollArea} behavior={Platform.OS === "ios" ? "padding" : undefined}>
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
          <TextInput
            style={[styles.textArea, descFocused && styles.inputFocused, { fontFamily: font("regular") }]}
            placeholderTextColor="#9AA6B2"
            multiline
            numberOfLines={4}
            value={description}
            onChangeText={setDescription}
            onFocus={() => setDescFocused(true)}
            onBlur={() => setDescFocused(false)}
          />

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
            // The required spec array and the live `stops` array only line up
            // index-for-index at the front (leading required stops never
            // move) and, for a non-round option, at the very end (the
            // required dropoff — see addStop). Extras sit in between with no
            // spec of their own, and Round Trip's auto-return stop is a live
            // stop with no spec at all, always last.
            const optionEndsInDropoff = selectedOption.stops[selectedOption.stops.length - 1]?.kind === "dropoff";
            const isRound = selectedOption.supportsTripTypes && tripType === "round";
            const leadingRequiredCount = isRound ? requiredCount : requiredCount - (optionEndsInDropoff ? 1 : 0);

            return stops.map((stop, index) => {
              const isLastStop = index === stops.length - 1;
              const isAutoReturnStop = isRound && isLastStop;
              const spec =
                index < leadingRequiredCount
                  ? selectedOption.stops[index]
                  : !isRound && isLastStop && optionEndsInDropoff
                    ? selectedOption.stops[requiredCount - 1]
                    : undefined;
              const prompt = spec?.prompt
                ? translatedPrompt(spec.prompt)
                : isAutoReturnStop
                  ? t("newErrand.returnToPickup")
                  : t("newErrand.additionalStop");
              const isPinnedTail = isLastStop && (optionEndsInDropoff || isRound);
              const removable = index >= leadingRequiredCount && !isPinnedTail;
              const isSet = stop.lat != null;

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
                      {removable && (
                        <Pressable onPress={() => removeStop(index)} hitSlop={8}>
                          <Ionicons name="close-circle" size={20} color="#C7CDD3" />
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
              <View style={[styles.input, styles.budgetInputRow, budgetFocused && styles.inputFocused]}>
                <TextInput
                  style={[styles.budgetInput, { fontFamily: font("regular") }]}
                  placeholderTextColor="#9AA6B2"
                  keyboardType="number-pad"
                  value={maxBudgetEtb}
                  onChangeText={setMaxBudgetEtb}
                  onFocus={() => setBudgetFocused(true)}
                  onBlur={() => setBudgetFocused(false)}
                />
                <Text style={[styles.budgetSuffix, { fontFamily: font("bold") }]}>{t("newErrand.currencySuffix")}</Text>
              </View>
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
  budgetInputRow: { flexDirection: "row", alignItems: "center", padding: 0, paddingLeft: 14 },
  budgetInput: { flex: 1, fontSize: 13, color: COLORS.navy, paddingVertical: 14 },
  budgetSuffix: {
    fontSize: 12.5,
    color: COLORS.slate,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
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
