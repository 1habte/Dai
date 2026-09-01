import { useEffect, useRef, useState } from "react";
import {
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
import { ErrandType, PILLARS, StopKind, createErrand } from "../../lib/errands";
import { getCurrentLocation, reverseGeocode } from "../../lib/location";
import { autocompleteAddress, AddressSuggestion } from "../../lib/mapboxSearch";
import { AdjustablePinMap } from "../../components/AdjustablePinMap";
import { LoadingDots } from "../../components/LoadingDots";
import { ScreenHeader } from "../../components/ScreenHeader";
import { friendlyErrorMessage } from "../../lib/errorMessage";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

type TripType = "one_way" | "round" | "multi_stop";
const TRIP_TYPES: { key: TripType; label: string }[] = [
  { key: "one_way", label: "One Way" },
  { key: "round", label: "Round Trip" },
  { key: "multi_stop", label: "Multi Stop" },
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
  const [suggestions, setSuggestions] = useState<Record<number, AddressSuggestion[]>>({});
  const [adjustingIndex, setAdjustingIndex] = useState<number | null>(null);
  const [busyIndex, setBusyIndex] = useState<number | null>(null);
  const [maxBudgetEtb, setMaxBudgetEtb] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const requiredCount = selectedOption.stops.length;

  // Each option has its own fixed set of required stops (a pickup + dropoff
  // for Shoe Polishing, a single drop-off for a "buy it for me" request,
  // etc.) — switching options starts the stop list over from that shape.
  useEffect(() => {
    setStops(selectedOption.stops.map((s) => emptyStop(s.kind)));
    setSuggestions({});
    setAdjustingIndex(null);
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
          ? { ...s, lat: pickup.lat, lng: pickup.lng, label: pickup.label ? `Return to ${pickup.label}` : "" }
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
            label: pickup?.label ? `Return to ${pickup.label}` : "",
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

  function onQueryChange(index: number, text: string) {
    updateStop(index, { query: text });
    if (debounceRef.current[index]) clearTimeout(debounceRef.current[index]);
    if (text.trim().length < 3) {
      setSuggestions((prev) => ({ ...prev, [index]: [] }));
      return;
    }
    debounceRef.current[index] = setTimeout(async () => {
      const results = await autocompleteAddress(text);
      setSuggestions((prev) => ({ ...prev, [index]: results }));
    }, 350);
  }

  function selectSuggestion(index: number, suggestion: AddressSuggestion) {
    updateStop(index, { lat: suggestion.lat, lng: suggestion.lng, label: suggestion.label, query: suggestion.label });
    setSuggestions((prev) => ({ ...prev, [index]: [] }));
  }

  function clearStop(index: number) {
    updateStop(index, { lat: null, lng: null, label: "", query: "" });
    setAdjustingIndex((prev) => (prev === index ? null : prev));
  }

  async function useCurrentLocationFor(index: number) {
    setError(null);
    setBusyIndex(index);
    try {
      const loc = await getCurrentLocation();
      updateStop(index, { lat: loc.lat, lng: loc.lng, label: loc.label, query: loc.label });
      setSuggestions((prev) => ({ ...prev, [index]: [] }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not get your location");
    } finally {
      setBusyIndex(null);
    }
  }

  function onAdjustPin(index: number, lat: number, lng: number) {
    updateStop(index, { lat, lng });
    reverseGeocode(lat, lng).then((loc) => updateStop(index, { label: loc.label, query: loc.label }));
  }

  function addStop() {
    setStops((prev) => [...prev, emptyStop("dropoff")]);
  }

  function removeStop(index: number) {
    setStops((prev) => prev.filter((_, i) => i !== index));
    setAdjustingIndex((prev) => (prev === index ? null : prev));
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
      router.replace({ pathname: "/errand/[id]/confirmed", params: { id: errand.id } });
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  const showAddStop =
    selectedOption.allowExtraStops || (selectedOption.supportsTripTypes && tripType === "multi_stop");

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScreenHeader title={`RUNNR ${pillar.word}`} fallbackHref="/" />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.banner}>
          {pillar.bannerImage ? (
            <Image source={pillar.bannerImage} style={styles.bannerImage} resizeMode="cover" />
          ) : (
            <View style={styles.bannerFallback}>
              <Ionicons name={pillar.icon} size={26} color={COLORS.amber} />
            </View>
          )}
          <LinearGradient colors={["transparent", "rgba(3,27,53,0.85)"]} style={styles.bannerOverlay}>
            <Text style={styles.bannerTagline}>{pillar.tagline}</Text>
          </LinearGradient>
        </View>

        {pillar.options.length > 1 && (
          <>
            <Text style={styles.label}>What kind of {pillar.word.toLowerCase()}?</Text>
            <View style={styles.optionList}>
              {pillar.options.map((option, i) => {
                const active = option.label === selectedOption.label;
                return (
                  <Pressable
                    key={option.label}
                    onPress={() => setSelectedLabel(option.label)}
                    style={[
                      styles.optionRow,
                      i === pillar.options.length - 1 && styles.optionRowLast,
                      active && styles.optionRowActive,
                    ]}
                  >
                    {option.image ? (
                      <Image source={option.image} style={styles.optionThumb} resizeMode="cover" />
                    ) : (
                      <View style={styles.optionThumbFallback}>
                        <Ionicons name={pillar.icon} size={20} color={COLORS.amber} />
                      </View>
                    )}
                    <View style={styles.optionTextCol}>
                      <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                        {option.label}
                      </Text>
                      <Text style={styles.optionHint} numberOfLines={1}>
                        {option.hint}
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

        <Text style={styles.label}>Tell us what you need</Text>
        <TextInput
          style={styles.textArea}
          placeholder={selectedOption.hint}
          placeholderTextColor="#9AA6B2"
          multiline
          numberOfLines={4}
          value={description}
          onChangeText={setDescription}
        />

        {selectedOption.supportsTripTypes && (
          <>
            <Text style={styles.label}>Trip type</Text>
            <View style={styles.tripTypeRow}>
              {TRIP_TYPES.map((t) => {
                const active = tripType === t.key;
                return (
                  <Pressable
                    key={t.key}
                    style={[styles.tripTypeButton, active && styles.tripTypeButtonActive]}
                    onPress={() => handleTripTypeChange(t.key)}
                  >
                    <Text style={[styles.tripTypeText, active && styles.tripTypeTextActive]}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        <Text style={styles.label}>
          {requiredCount > 1 || stops.length > requiredCount ? "Locations" : "Location"}
        </Text>
        <View style={styles.stopList}>
          {stops.map((stop, index) => {
            const spec = selectedOption.stops[index];
            const isAutoReturnStop = selectedOption.supportsTripTypes && tripType === "round" && index === requiredCount;
            const prompt = spec?.prompt ?? (isAutoReturnStop ? "Return to pickup" : "Additional stop");
            const removable = index >= requiredCount && !isAutoReturnStop;
            const busy = busyIndex === index;
            const rowSuggestions = suggestions[index] ?? [];
            const isSet = stop.lat != null;
            const isAdjusting = adjustingIndex === index;

            return (
              <View key={index} style={styles.stopCard}>
                <View style={styles.stopHeaderRow}>
                  <View
                    style={[
                      styles.stopBadge,
                      { backgroundColor: stop.kind === "dropoff" ? COLORS.amber : COLORS.navy },
                    ]}
                  >
                    <Text style={styles.stopBadgeText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.stopPrompt}>{prompt}</Text>
                  {removable && (
                    <Pressable onPress={() => removeStop(index)} hitSlop={8}>
                      <Ionicons name="close-circle" size={20} color="#C7CDD3" />
                    </Pressable>
                  )}
                </View>

                {isAutoReturnStop ? (
                  <View style={styles.resolvedRow}>
                    <Ionicons name="repeat" size={14} color={COLORS.amber} />
                    <Text style={styles.resolvedText} numberOfLines={2}>
                      {stop.label || "Set your pickup location above first"}
                    </Text>
                  </View>
                ) : isSet ? (
                  <>
                    <View style={styles.resolvedRow}>
                      <Ionicons name="location" size={14} color={COLORS.amber} />
                      <Text style={styles.resolvedText} numberOfLines={2}>
                        {stop.label}
                      </Text>
                    </View>
                    <View style={styles.stopActionsRow}>
                      <Pressable onPress={() => clearStop(index)}>
                        <Text style={styles.stopActionText}>Change</Text>
                      </Pressable>
                      <Pressable onPress={() => setAdjustingIndex(isAdjusting ? null : index)}>
                        <Text style={styles.stopActionText}>{isAdjusting ? "Done" : "Adjust pin"}</Text>
                      </Pressable>
                    </View>
                    {isAdjusting && (
                      <AdjustablePinMap
                        lat={stop.lat!}
                        lng={stop.lng!}
                        onChange={(lat, lng) => onAdjustPin(index, lat, lng)}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Search an address"
                      placeholderTextColor="#9AA6B2"
                      value={stop.query}
                      onChangeText={(text) => onQueryChange(index, text)}
                    />
                    {rowSuggestions.length > 0 && (
                      <View style={styles.suggestionList}>
                        {rowSuggestions.map((s) => (
                          <Pressable
                            key={s.id}
                            style={styles.suggestionRow}
                            onPress={() => selectSuggestion(index, s)}
                          >
                            <Ionicons name="location-outline" size={14} color={COLORS.slate} />
                            <Text style={styles.suggestionText} numberOfLines={2}>
                              {s.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    )}
                    <Pressable
                      style={styles.locationButton}
                      onPress={() => useCurrentLocationFor(index)}
                      disabled={busy}
                    >
                      {busy ? (
                        <LoadingDots size={5} />
                      ) : (
                        <>
                          <Ionicons name="locate" size={15} color={COLORS.amber} />
                          <Text style={styles.locationButtonText}>Use my current location</Text>
                        </>
                      )}
                    </Pressable>
                  </>
                )}
              </View>
            );
          })}

          {showAddStop && (
            <Pressable style={styles.addStopButton} onPress={addStop}>
              <Ionicons name="add-circle-outline" size={18} color={COLORS.amber} />
              <Text style={styles.addStopButtonText}>Add another stop</Text>
            </Pressable>
          )}
        </View>

        <Text style={[styles.label, { marginTop: 6 }]}>Max budget for the item (optional)</Text>
        <TextInput
          style={styles.input}
          placeholderTextColor="#9AA6B2"
          keyboardType="number-pad"
          value={maxBudgetEtb}
          onChangeText={setMaxBudgetEtb}
        />

        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: 20 + insets.bottom }]}>
        <Pressable
          style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
          onPress={submit}
          disabled={!canSubmit}
        >
          {loading ? (
            <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} />
          ) : (
            <Text style={styles.submitButtonText}>Confirm & Request</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 60 },
  banner: {
    height: 150,
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 20,
    backgroundColor: COLORS.white,
  },
  bannerImage: { width: "100%", height: "100%" },
  bannerFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(254,86,1,0.1)",
  },
  bannerOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 30,
    paddingBottom: 14,
  },
  bannerTagline: { color: COLORS.white, fontSize: 15, fontWeight: "800" },
  label: {
    color: COLORS.slate,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
    marginTop: 6,
  },
  optionList: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    marginBottom: 20,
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
  optionRowActive: { backgroundColor: "rgba(254,86,1,0.06)" },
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
    backgroundColor: "rgba(254,86,1,0.1)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  optionTextCol: { flex: 1 },
  optionLabel: { color: COLORS.navy, fontSize: 13.5, fontWeight: "600" },
  optionLabelActive: { fontWeight: "700" },
  optionHint: { color: COLORS.slate, fontSize: 11.5, marginTop: 2 },
  optionRadio: { flexShrink: 0 },
  textArea: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 13,
    color: COLORS.navy,
    textAlignVertical: "top",
    minHeight: 90,
    marginBottom: 4,
  },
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
  tripTypeText: { color: COLORS.navy, fontSize: 12.5, fontWeight: "700" },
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
  stopList: { gap: 14, marginBottom: 10 },
  stopCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  stopHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stopBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stopBadgeText: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  stopPrompt: { flex: 1, color: COLORS.navy, fontSize: 13.5, fontWeight: "700" },
  resolvedRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "rgba(254,86,1,0.06)",
    borderRadius: 10,
    padding: 8,
  },
  resolvedText: { flex: 1, color: COLORS.navy, fontSize: 12.5, fontWeight: "600" },
  stopActionsRow: { flexDirection: "row", gap: 18 },
  stopActionText: { color: COLORS.amber, fontSize: 12, fontWeight: "700" },
  searchInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.navy,
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    alignSelf: "flex-start",
    backgroundColor: "rgba(254,86,1,0.1)",
    borderWidth: 1,
    borderColor: "rgba(254,86,1,0.3)",
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  locationButtonText: { color: COLORS.amber, fontSize: 12.5, fontWeight: "700" },
  suggestionList: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: "hidden",
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionText: { flex: 1, color: COLORS.navy, fontSize: 12.5 },
  addStopButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1.5,
    borderColor: "rgba(254,86,1,0.35)",
    borderStyle: "dashed",
    borderRadius: 14,
    paddingVertical: 12,
  },
  addStopButtonText: { color: COLORS.amber, fontSize: 13, fontWeight: "700" },
  error: { color: "#DC2626", fontSize: 12, marginTop: 10 },
  footer: {
    padding: 20,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  submitButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  submitButtonDisabled: { opacity: 0.5 },
  submitButtonText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
});
