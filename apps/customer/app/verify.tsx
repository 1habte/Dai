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
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "../lib/supabase";
import { LoadingDots } from "../components/LoadingDots";
import { friendlyErrorMessage } from "../lib/errorMessage";

const COLORS = { navy: "#031B35", amber: "#FE5601", slate: "#6D7278", white: "#FFFFFF" };

export default function VerifyScreen() {
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function verify() {
    setError(null);
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone,
      token: code,
      type: "sms",
    });
    setLoading(false);
    if (verifyError) {
      setError(friendlyErrorMessage(verifyError.message));
      return;
    }
    router.replace("/");
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Image source={require("../assets/runnr_mark_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Text style={styles.title}>Enter the code</Text>
      <Text style={styles.subtitle}>We sent a 6-digit code to {phone}.</Text>

      <TextInput
        style={styles.input}
        placeholderTextColor="#9AA6B2"
        keyboardType="number-pad"
        maxLength={6}
        value={code}
        onChangeText={setCode}
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={[styles.button, (loading || code.length < 6) && styles.buttonDisabled]}
        onPress={verify}
        disabled={loading || code.length < 6}
      >
        {loading ? (
          <LoadingDots colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
        ) : (
          <Text style={styles.buttonText}>Verify</Text>
        )}
      </Pressable>

      <Pressable style={styles.backLink} onPress={() => router.back()}>
        <Text style={styles.backLinkText}>Use a different number</Text>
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
  title: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 8,
  },
  subtitle: {
    color: "#B9C4D0",
    fontSize: 13,
    marginBottom: 28,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.white,
    fontSize: 20,
    letterSpacing: 6,
    marginBottom: 16,
  },
  error: {
    color: "#F87171",
    fontSize: 13,
    marginBottom: 12,
  },
  button: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    marginBottom: 16,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: "700",
  },
  backLink: {
    alignItems: "center",
  },
  backLinkText: {
    color: "#B9C4D0",
    fontSize: 13,
  },
});
