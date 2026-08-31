import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { apiDelete } from "../../../lib/api";
import { useSession } from "../../../context/session";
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
  red: "#DC2626",
};

const CONFIRM_WORD = "DELETE";

export default function DeleteAccountScreen() {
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
        "Couldn't delete account",
        friendlyErrorMessage(err instanceof Error ? err.message : "Try again later."),
      );
    }
  }

  const canDelete = confirmText === CONFIRM_WORD && !deleting;

  return (
    <View style={styles.container}>
      <ScreenHeader title="Delete Account" />

      <View style={styles.body}>
        <View style={styles.warningIcon}>
          <Ionicons name="warning" size={28} color={COLORS.red} />
        </View>

        <Text style={styles.warningTitle}>This can&apos;t be undone</Text>
        <Text style={styles.warningText}>
          Deleting your account permanently removes your login access. Your name, email, and
          address will be erased. Past orders are kept on file for record-keeping but are no
          longer linked to identifying information.
        </Text>

        <Text style={styles.label}>
          Type <Text style={styles.confirmWord}>{CONFIRM_WORD}</Text> to confirm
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
            <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} />
          ) : (
            <Text style={styles.buttonText}>Permanently Delete My Account</Text>
          )}
        </Pressable>
      </View>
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
  warningTitle: { color: COLORS.navy, fontSize: 17, fontWeight: "800", textAlign: "center", marginBottom: 8 },
  warningText: { color: COLORS.slate, fontSize: 13, lineHeight: 19, textAlign: "center", marginBottom: 28 },
  label: { color: COLORS.navy, fontSize: 13, fontWeight: "600", marginBottom: 8 },
  confirmWord: { color: COLORS.red, fontWeight: "800" },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: "700",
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
  buttonText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
});
