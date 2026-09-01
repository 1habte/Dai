import { useState } from "react";
import {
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
import { ErrandType, PILLARS, createErrand } from "../../lib/errands";
import { getCurrentLocation } from "../../lib/location";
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

// Placeholder city-center coordinate — no geocoding is wired up yet (see project plan, Phase 4).
const ADDIS_ABABA_CENTER = { lat: 9.005, lng: 38.7635 };

export default function NewErrandScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ pillar?: string; type?: ErrandType; query?: string }>();

  const pillar = PILLARS.find((p) => p.key === params.pillar) ?? PILLARS.find((p) => p.key === "find")!;
  const initialOption =
    pillar.options.find((o) => o.type === params.type) ?? pillar.options[0];

  const [selectedLabel, setSelectedLabel] = useState(initialOption.label);
  const [description, setDescription] = useState(params.query ?? "");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [maxBudgetEtb, setMaxBudgetEtb] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedOption = pillar.options.find((o) => o.label === selectedLabel) ?? initialOption;
  const canSubmit = description.trim().length > 0 && address.trim().length > 0 && !loading;

  async function useCurrentLocation() {
    setError(null);
    setLocating(true);
    try {
      const location = await getCurrentLocation();
      setCoords({ lat: location.lat, lng: location.lng });
      setAddress(location.label);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not get your location");
    } finally {
      setLocating(false);
    }
  }

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const dropoff = coords ?? ADDIS_ABABA_CENTER;
      const errand = await createErrand({
        type: selectedOption.type,
        inputs: [{ kind: "text", content: description.trim() }],
        stops: [
          {
            order: 1,
            type: "dropoff",
            lat: dropoff.lat,
            lng: dropoff.lng,
            label: address.trim(),
          },
        ],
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
                    <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                      {option.label}
                    </Text>
                    <Ionicons
                      name={active ? "radio-button-on" : "radio-button-off"}
                      size={20}
                      color={active ? COLORS.amber : "#C7CDD3"}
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

        <Text style={styles.label}>Drop-off location</Text>
        <TextInput
          style={styles.input}
          placeholderTextColor="#9AA6B2"
          value={address}
          onChangeText={(text) => {
            setAddress(text);
            // Editing by hand after using GPS means the coordinates no
            // longer match what's typed — fall back to the city-center
            // placeholder rather than silently keeping a stale location.
            setCoords(null);
          }}
        />
        <Pressable style={styles.locationButton} onPress={useCurrentLocation} disabled={locating}>
          {locating ? (
            <LoadingDots size={5} />
          ) : (
            <>
              <Ionicons name="locate" size={15} color={COLORS.amber} />
              <Text style={styles.locationButtonText}>Use my current location</Text>
            </>
          )}
        </Pressable>

        <Text style={styles.label}>Max budget for the item (optional)</Text>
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
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  optionRowLast: { borderBottomWidth: 0 },
  optionRowActive: { backgroundColor: "rgba(254,86,1,0.06)" },
  optionLabel: { color: COLORS.navy, fontSize: 13.5, fontWeight: "600" },
  optionLabelActive: { fontWeight: "700" },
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
    marginBottom: 4,
  },
  locationButtonText: { color: COLORS.amber, fontSize: 12.5, fontWeight: "700" },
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
