import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { apiDelete } from "../../../lib/api";
import { useSession } from "../../../context/session";
import { LoadingDots } from "../../../components/LoadingDots";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { friendlyErrorMessage } from "../../../lib/errorMessage";
import { useAppFont } from "../../../lib/useAppFont";

const CONFIRM_WORD = "DELETE";

export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const { signOut } = useSession();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function deleteAccount() {
    setDeleting(true);
    try {
      await apiDelete("/auth/me");
      await signOut();
    } catch (err) {
      setDeleting(false);
      Alert.alert(
        t("deleteAccount.couldNotDeleteTitle"),
        friendlyErrorMessage(err instanceof Error ? err.message : t("deleteAccount.couldNotDeleteFallback")),
      );
    }
  }

  const canDelete = confirmText === CONFIRM_WORD && !deleting;

  return (
    <View style={styles.container}>
      <ScreenHeader title={t("deleteAccount.title")} />

      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={styles.warningIcon}>
          <Ionicons name="warning" size={28} color={COLORS.red} />
        </View>

        <Text style={[styles.warningTitle, { fontFamily: font("extrabold") }]}>{t("deleteAccount.warningTitle")}</Text>
        <Text style={[styles.warningText, { fontFamily: font("regular") }]}>{t("deleteAccount.warningText")}</Text>

        <Text style={[styles.label, { fontFamily: font("semibold") }]}>
          {t("deleteAccount.typeToConfirmPrefix")} <Text style={styles.confirmWord}>{CONFIRM_WORD}</Text>{" "}
          {t("deleteAccount.typeToConfirmSuffix")}
        </Text>
        <TextInput
          style={styles.input}
          value={confirmText}
          onChangeText={setConfirmText}
          autoCapitalize="characters"
          autoCorrect={false}
        />

        <Pressable
          style={[styles.button, !canDelete && styles.buttonDisabled]}
          onPress={deleteAccount}
          disabled={!canDelete}
        >
          {deleting ? (
            <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
          ) : (
            <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("deleteAccount.deleteButton")}</Text>
          )}
        </Pressable>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 20 },
  warningIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FCE8E8",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
  },
  warningTitle: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold, textAlign: "center", marginBottom: 8 },
  warningText: { color: COLORS.slate, fontSize: 13, lineHeight: 19, textAlign: "center", marginBottom: 28 },
  label: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.semibold, marginBottom: 8 },
  confirmWord: { color: COLORS.red, fontFamily: FONT.extrabold },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.navy,
    fontSize: 16,
    fontFamily: FONT.bold,
    letterSpacing: 1,
    marginBottom: 20,
  },
  button: {
    backgroundColor: COLORS.red,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: COLORS.white, fontSize: 14, fontFamily: FONT.bold },
});
