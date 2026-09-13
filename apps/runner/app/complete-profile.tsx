import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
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
import { useTranslation } from "react-i18next";
import { apiPatch } from "../lib/api";
import { useSession } from "../context/session";
import { LoadingDots } from "../components/LoadingDots";
import { friendlyErrorMessage } from "../lib/errorMessage";
import { useAppFont } from "../lib/useAppFont";

export default function CompleteProfileScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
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
      <Image source={require("../assets/dai_mark_red_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Text style={[styles.title, { fontFamily: font("bold") }]}>{t("completeProfile.title")}</Text>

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
          <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
        ) : (
          <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("completeProfile.continue")}</Text>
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
  title: { color: COLORS.white, fontSize: 22, fontFamily: FONT.bold, marginBottom: 8 },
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
  buttonText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
});
