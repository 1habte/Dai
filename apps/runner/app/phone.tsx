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
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { supabase } from "../lib/supabase";
import { LoadingDots } from "../components/LoadingDots";
import { friendlyErrorMessage } from "../lib/errorMessage";
import { useAppFont } from "../lib/useAppFont";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

export default function PhoneScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const [localNumber, setLocalNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleChange(text: string) {
    setLocalNumber(text.replace(/\D/g, "").slice(0, LOCAL_NUMBER_LENGTH));
  }

  async function sendCode() {
    const phone = COUNTRY_CODE + localNumber;
    setError(null);
    setLoading(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({ phone });
    setLoading(false);
    if (otpError) {
      setError(friendlyErrorMessage(otpError.message));
      return;
    }
    router.push({ pathname: "/verify", params: { phone } });
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Pressable
        style={[styles.backButton, { top: 20 + insets.top }]}
        onPress={() => router.back()}
      >
        <Ionicons name="chevron-back" size={22} color={COLORS.white} />
      </Pressable>

      <Image source={require("../assets/dai_mark_red_on_dark.png")} style={styles.mark} resizeMode="contain" />
      <Text style={[styles.title, { fontFamily: font("bold") }]}>{t("phone.title")}</Text>
      <Text style={[styles.subtitle, { fontFamily: font("regular") }]}>{t("phone.subtitle")}</Text>

      <View style={styles.inputRow}>
        <Text style={styles.prefix}>{COUNTRY_CODE}</Text>
        <View style={styles.prefixDivider} />
        <TextInput
          style={styles.inputFlex}
          placeholderTextColor="#9AA6B2"
          keyboardType="phone-pad"
          autoComplete="tel"
          value={localNumber}
          onChangeText={handleChange}
          maxLength={LOCAL_NUMBER_LENGTH}
        />
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={[
          styles.button,
          (loading || localNumber.length < LOCAL_NUMBER_LENGTH) && styles.buttonDisabled,
        ]}
        onPress={sendCode}
        disabled={loading || localNumber.length < LOCAL_NUMBER_LENGTH}
      >
        {loading ? (
          <LoadingDots colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
        ) : (
          <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("phone.sendCode")}</Text>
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
  backButton: {
    position: "absolute",
    left: 20,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  mark: {
    width: 108,
    height: 108,
    alignSelf: "center",
    marginBottom: 32,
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
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  prefix: {
    color: COLORS.white,
    fontSize: 16,
    fontFamily: FONT.bold,
  },
  prefixDivider: {
    width: 1,
    height: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginHorizontal: 12,
  },
  inputFlex: {
    flex: 1,
    color: COLORS.white,
    fontSize: 16,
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
    fontFamily: FONT.bold,
  },
});
