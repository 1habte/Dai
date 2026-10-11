import { COLORS, FONT } from "../../lib/theme";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { apiPatch } from "../../lib/api";
import { useSession } from "../../context/session";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

export default function ChangeNameScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useSession();
  const [name, setName] = useState(profile?.fullName ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const trimmed = name.trim();
    if (trimmed.length < 2) return;
    setError(null);
    setLoading(true);
    try {
      await apiPatch("/auth/me", { fullName: trimmed });
      await refreshProfile();
      router.back();
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("changeName.errorFallback")));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("changeName.title")}</Text>
        <View style={{ width: 22 }} />
      </View>

      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Text style={[styles.label, { fontFamily: font("semibold") }]}>{t("changeName.label")}</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoComplete="name"
          autoFocus
        />
        {error && <Text style={styles.error}>{error}</Text>}
        <Pressable
          style={[styles.button, (loading || name.trim().length < 2) && styles.buttonDisabled]}
          onPress={save}
          disabled={loading || name.trim().length < 2}
        >
          {loading ? (
            <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
          ) : (
            <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("changeName.save")}</Text>
          )}
        </Pressable>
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
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.navy,
    fontSize: 16,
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
