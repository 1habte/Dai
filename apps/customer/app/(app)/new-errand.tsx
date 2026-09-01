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
  const [suggestions, setSuggestions] = useState<Record<number, AddressSuggestion[]>>({});
  const [adjustingIndex, setAdjustingIndex] = useState<number | null>(null);
  const [busyIndex, setBusyIndex] = useState<number | null>(null);
  const [maxBudgetEtb, setMaxBudgetEtb] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  // Each option has its own fixed set of required stops (a pickup + dropoff
  // for Shoe Polishing, a single drop-off for a "buy it for me" request,
  // etc.) — switching options starts the stop list over from that shape.
  useEffect(() => {
    setStops(selectedOption.stops.map((s) => emptyStop(s.kind)));
    setSuggestions({});
    setAdjustingIndex(null);
  }, [selectedOption]);

  const requiredCount = selectedOption.stops.length;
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

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScreenHeader title={`RUNNR ${pillar.word}`} fallbackHref="/" />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.pillarBanner}>
          <View style={styles.pillarIconWrap}>
            <Ionicons name={pillar.icon} size={20} color={COLORS.amber} />
          </View>
          <Text style={styles.pillarTagline}>{pillar.tagline}</Text>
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
                    {option.image && (
                      <Image source={option.image} style={styles.optionThumb} resizeMode="cover" />
                    )}
                    <View style={styles.optionTextCol}>
                      <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                        {option.label}
                      </Text>
                      {option.image && (
                        <Text style={styles.optionHint} numberOfLines={1}>
                          {option.hint}
                        </Text>
                      )}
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

        <Text style={styles.label}>
          {requiredCount > 1 || stops.length > requiredCount ? "Locations" : "Location"}
        </Text>
        <View style={styles.stopList}>
          {stops.map((stop, index) => {
            const spec = selectedOption.stops[index];
            const prompt = spec?.prompt ?? "Additional stop";
            const removable = index >= requiredCount;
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

                {isSet ? (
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
                    <View style={styles.searchRow}>
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Search an address"
                        placeholderTextColor="#9AA6B2"
                        value={stop.query}
                        onChangeText={(text) => onQueryChange(index, text)}
                      />
                      <Pressable
                        style={styles.locationButton}
                        onPress={() => useCurrentLocationFor(index)}
                        disabled={busy}
                      >
                        {busy ? <LoadingDots size={4} /> : <Ionicons name="locate" size={16} color={COLORS.white} />}
                      </Pressable>
                    </View>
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
                  </>
                )}
              </View>
            );
          })}

          {selectedOption.allowExtraStops && (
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
  scroll: { padding: 20, paddingBottom: 32 },
  pillarBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
  },
  pillarIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(254,86,1,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  pillarTagline: { flex: 1, color: COLORS.navy, fontSize: 14, fontWeight: "700" },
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
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  optionRowLast: { borderBottomWidth: 0 },
  optionRowActive: { backgroundColor: "rgba(254,86,1,0.06)" },
  optionThumb: { width: 44, height: 44, borderRadius: 12, backgroundColor: COLORS.bg, flexShrink: 0 },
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
  stopList: { gap: 12, marginBottom: 8 },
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
  searchRow: { flexDirection: "row", gap: 8 },
  searchInput: {
    flex: 1,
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
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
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
