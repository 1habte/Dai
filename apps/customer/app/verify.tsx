import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
import { useEffect, useState } from "react";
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
import { useTranslation } from "react-i18next";
import { supabase } from "../lib/supabase";
import { LoadingDots } from "../components/LoadingDots";
import { friendlyErrorMessage } from "../lib/errorMessage";
import { useAppFont } from "../lib/useAppFont";

function formatCountdown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function VerifyScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(120);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  async function resend() {
    setError(null);
    setResending(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({ phone });
    setResending(false);
    if (otpError) {
      setError(friendlyErrorMessage(otpError.message));
      return;
    }
    setResendSeconds(120);
  }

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
      <Image source={require("../assets/dai_mark_red_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Text style={[styles.title, { fontFamily: font("bold") }]}>{t("verify.title")}</Text>
      <Text style={[styles.subtitle, { fontFamily: font("regular") }]}>{t("verify.subtitle", { phone })}</Text>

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
          <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("verify.verify")}</Text>
        )}
      </Pressable>

      <Pressable
        style={styles.resendLink}
        onPress={resend}
        disabled={resendSeconds > 0 || resending}
        hitSlop={8}
      >
        {resending ? (
          <LoadingDots size={5} colors={["#B9C4D0", "#B9C4D0", "#B9C4D0"]} />
        ) : (
          <Text style={[styles.resendLinkText, { fontFamily: font("semibold") }]}>
            {resendSeconds > 0
              ? t("verify.resendIn", { time: formatCountdown(resendSeconds) })
              : t("verify.resendCode")}
          </Text>
        )}
      </Pressable>

      <Pressable style={styles.backLink} onPress={() => router.back()}>
        <Text style={[styles.backLinkText, { fontFamily: font("regular") }]}>{t("verify.useDifferentNumber")}</Text>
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
    fontFamily: FONT.bold,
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
    fontFamily: FONT.bold,
  },
  resendLink: {
    alignItems: "center",
    marginBottom: 14,
  },
  resendLinkText: {
    color: COLORS.amber,
    fontSize: 13.5,
  },
  backLink: {
    alignItems: "center",
  },
  backLinkText: {
    color: "#B9C4D0",
    fontSize: 13,
  },
});
