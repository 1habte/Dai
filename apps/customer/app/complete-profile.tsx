import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiPatch } from "../lib/api";
import { useSession } from "../context/session";
import { LoadingDots } from "../components/LoadingDots";
import { friendlyErrorMessage } from "../lib/errorMessage";

const COLORS = { navy: "#031B35", amber: "#FE5601", white: "#FFFFFF" };

export default function CompleteProfileScreen() {
  const { refreshProfile } = useSession();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      await apiPatch("/auth/me", { fullName: name.trim() });
      await refreshProfile();
      // No explicit navigation — the root layout's Stack.Protected guards react to
      // the refreshed profile and swap to the (app) group automatically.
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : null));
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Image source={require("../assets/runnr_mark_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Text style={styles.title}>Who should we call you?</Text>

      <TextInput
        style={styles.input}
        placeholderTextColor="#9AA6B2"
        autoCapitalize="words"
        autoComplete="name"
        value={name}
        onChangeText={setName}
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={[styles.button, (loading || name.trim().length < 2) && styles.buttonDisabled]}
        onPress={submit}
        disabled={loading || name.trim().length < 2}
      >
        {loading ? (
          <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} />
        ) : (
          <Text style={styles.buttonText}>Continue</Text>
        )}
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.navy,
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  mark: {
    width: 108,
    height: 108,
    alignSelf: "center",
    marginBottom: 24,
  },
  title: { color: COLORS.white, fontSize: 22, fontWeight: "700", marginBottom: 8 },
  subtitle: { color: "#B9C4D0", fontSize: 13, marginBottom: 28 },
  input: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.white,
    fontSize: 16,
    marginBottom: 16,
  },
  error: { color: "#F87171", fontSize: 13, marginBottom: 12 },
  button: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },
});
