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
import { ERRAND_TYPES, ErrandType, createErrand } from "../../lib/errands";
import { LoadingDots } from "../../components/LoadingDots";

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
  const params = useLocalSearchParams<{ type?: ErrandType; query?: string }>();
  const [type, setType] = useState<ErrandType>(params.type ?? "custom_procurement");
  const [description, setDescription] = useState(params.query ?? "");
  const [address, setAddress] = useState("");
  const [maxBudgetEtb, setMaxBudgetEtb] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = description.trim().length > 0 && address.trim().length > 0 && !loading;

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const errand = await createErrand({
        type,
        inputs: [{ kind: "text", content: description.trim() }],
        stops: [
          {
            order: 1,
            type: "dropoff",
            lat: ADDIS_ABABA_CENTER.lat,
            lng: ADDIS_ABABA_CENTER.lng,
            label: address.trim(),
          },
        ],
        maxBudgetEtb: maxBudgetEtb ? Number(maxBudgetEtb) : undefined,
      });
      router.replace({ pathname: "/errand/[id]/confirmed", params: { id: errand.id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={styles.headerTitle}>New Errand</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>What kind of errand?</Text>
        <View style={styles.chipRow}>
          {ERRAND_TYPES.map((t) => {
            const active = t.value === type;
            return (
              <Pressable
                key={t.value}
                onPress={() => setType(t.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Tell us what you need</Text>
        <TextInput
          style={styles.textArea}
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
          onChangeText={setAddress}
        />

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

      <View style={styles.footer}>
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
  scroll: { padding: 20, paddingBottom: 32 },
  label: {
    color: COLORS.slate,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
    marginTop: 6,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  chip: {
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 15,
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { color: COLORS.navy, fontSize: 12, fontWeight: "600" },
  chipTextActive: { color: COLORS.white },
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
