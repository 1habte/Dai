import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { apiPatch } from "../../../lib/api";
import { useSession } from "../../../context/session";
import { getCurrentLocation } from "../../../lib/location";
import { LoadingDots } from "../../../components/LoadingDots";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { friendlyErrorMessage } from "../../../lib/errorMessage";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

export default function AddressScreen() {
  const { profile, refreshProfile } = useSession();
  const [address, setAddress] = useState(profile?.address ?? "");
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function useCurrentLocation() {
    setError(null);
    setLocating(true);
    try {
      const location = await getCurrentLocation();
      setAddress(location.label);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not get your location");
    } finally {
      setLocating(false);
    }
  }

  async function save() {
    setError(null);
    setLoading(true);
    try {
      await apiPatch("/auth/me", { address: address.trim() });
      await refreshProfile();
      router.back();
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not save your address"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Address" />

      <View style={styles.body}>
        <Text style={styles.label}>Delivery address</Text>
        <TextInput
          style={styles.input}
          value={address}
          onChangeText={setAddress}
          multiline
          numberOfLines={3}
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
        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          style={[styles.button, (loading || address.trim().length < 2) && styles.buttonDisabled]}
          onPress={save}
          disabled={loading || address.trim().length < 2}
        >
          {loading ? <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} /> : (
            <Text style={styles.buttonText}>Save</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 20 },
  label: { color: COLORS.slate, fontSize: 12, fontWeight: "600", marginBottom: 8 },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.navy,
    fontSize: 14,
    textAlignVertical: "top",
    marginBottom: 16,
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
    marginBottom: 8,
  },
  locationButtonText: { color: COLORS.amber, fontSize: 12.5, fontWeight: "700" },
  error: { color: "#DC2626", fontSize: 13, marginBottom: 12 },
  button: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },
});
