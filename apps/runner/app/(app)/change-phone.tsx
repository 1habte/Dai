import { COLORS, FONT } from "../../lib/theme";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { supabase } from "../../lib/supabase";
import { useSession } from "../../context/session";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

export default function ChangePhoneScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { refreshProfile } = useSession();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [localNumber, setLocalNumber] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = COUNTRY_CODE + localNumber;

  async function sendCode() {
    setError(null);
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ phone });
    setLoading(false);
    if (updateError) {
      setError(friendlyErrorMessage(updateError.message));
      return;
    }
    setStep("code");
  }

  async function verifyCode() {
    setError(null);
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone,
      token: code,
      type: "phone_change",
    });
    setLoading(false);
    if (verifyError) {
      setError(friendlyErrorMessage(verifyError.message));
      return;
    }
    // The phone change itself already succeeded — don't block navigation on
    // this refresh; the profile picks up the new number next time it loads
    // even if this particular refresh call fails.
    try {
      await refreshProfile();
    } catch {
      // ignore — see comment above
    }
    router.back();
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("changePhone.title")}</Text>
        <View style={{ width: 22 }} />
      </View>

      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        {step === "phone" ? (
          <>
            <Text style={[styles.label, { fontFamily: font("semibold") }]}>{t("changePhone.newPhoneLabel")}</Text>
            <View style={styles.inputRow}>
              <Text style={styles.prefix}>{COUNTRY_CODE}</Text>
              <View style={styles.prefixDivider} />
              <TextInput
                style={styles.inputFlex}
                keyboardType="phone-pad"
                value={localNumber}
                onChangeText={(v) => setLocalNumber(v.replace(/\D/g, "").slice(0, LOCAL_NUMBER_LENGTH))}
                maxLength={LOCAL_NUMBER_LENGTH}
              />
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable
              style={[styles.button, (loading || localNumber.length < LOCAL_NUMBER_LENGTH) && styles.buttonDisabled]}
              onPress={sendCode}
              disabled={loading || localNumber.length < LOCAL_NUMBER_LENGTH}
            >
              {loading ? (
                <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
              ) : (
                <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("changePhone.sendCode")}</Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <Text style={[styles.label, { fontFamily: font("semibold") }]}>
              {t("changePhone.enterCodeSentTo", { phone })}
            </Text>
            <TextInput
              style={styles.codeInput}
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={setCode}
            />
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable
              style={[styles.button, (loading || code.length < 6) && styles.buttonDisabled]}
              onPress={verifyCode}
              disabled={loading || code.length < 6}
            >
              {loading ? (
                <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
              ) : (
                <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("changePhone.verify")}</Text>
              )}
            </Pressable>
          </>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold },
  body: { padding: 20 },
  label: { color: COLORS.slate, fontSize: 12, fontFamily: FONT.semibold, marginBottom: 8 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  prefix: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold },
  prefixDivider: { width: 1, height: 20, backgroundColor: COLORS.border, marginHorizontal: 12 },
  inputFlex: { flex: 1, color: COLORS.navy, fontSize: 16 },
  codeInput: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.navy,
    fontSize: 20,
    letterSpacing: 6,
    marginBottom: 16,
  },
  error: { color: COLORS.red, fontSize: 13, marginBottom: 12 },
  button: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
});
