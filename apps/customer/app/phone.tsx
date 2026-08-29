import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../lib/supabase";

const COLORS = { navy: "#1A3755", amber: "#F9A11D", slate: "#6D7278", white: "#FFFFFF" };

export default function PhoneScreen() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setError(null);
    setLoading(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({ phone });
    setLoading(false);
    if (otpError) {
      setError(otpError.message);
      return;
    }
    router.push({ pathname: "/verify", params: { phone } });
  }

  return (
    <View style={styles.container}>
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="chevron-back" size={22} color={COLORS.white} />
      </Pressable>

      <Text style={styles.wordmark}>RUNNR</Text>
      <Text style={styles.title}>Enter your phone number</Text>
      <Text style={styles.subtitle}>We&apos;ll text you a verification code.</Text>

      <TextInput
        style={styles.input}
        placeholder="+251 9XX XXX XXX"
        placeholderTextColor="#9AA6B2"
        keyboardType="phone-pad"
        autoComplete="tel"
        value={phone}
        onChangeText={setPhone}
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={[styles.button, (loading || phone.length < 8) && styles.buttonDisabled]}
        onPress={sendCode}
        disabled={loading || phone.length < 8}
      >
        {loading ? (
          <ActivityIndicator color={COLORS.navy} />
        ) : (
          <Text style={styles.buttonText}>Send Code</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.navy,
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  backButton: {
    position: "absolute",
    top: 60,
    left: 20,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  wordmark: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 48,
    textAlign: "center",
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
    fontSize: 16,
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
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: "700",
  },
});
