import { COLORS, FONT } from "../../lib/theme";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useRunnerProfile } from "../../context/runnerProfile";
import { listBanks, updateBankDetails, type Bank } from "../../lib/runners";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

// Where a runner's earnings actually land — set once here, not re-entered
// per payout. Chapa needs its own bank_code (from its GET /v1/banks list),
// not a routing number, hence the picker instead of free text.
export default function BankDetailsScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { runner, refresh } = useRunnerProfile();

  const [banks, setBanks] = useState<Bank[]>([]);
  const [banksLoading, setBanksLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [bankCode, setBankCode] = useState(runner?.bankCode ?? "");
  const [accountNumber, setAccountNumber] = useState(runner?.bankAccountNumber ?? "");
  const [accountName, setAccountName] = useState(runner?.bankAccountName ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    listBanks()
      .then(setBanks)
      .catch(() => setError(t("bankDetails.loadBanksErrorFallback")))
      .finally(() => setBanksLoading(false));
  }, [t]);

  const selectedBank = banks.find((b) => String(b.id) === bankCode);
  const canSave = bankCode && accountNumber.trim().length >= 4 && accountName.trim().length >= 2;

  async function save() {
    if (!canSave) return;
    setError(null);
    setSaving(true);
    setSaved(false);
    try {
      await updateBankDetails({
        bankCode,
        bankAccountNumber: accountNumber.trim(),
        bankAccountName: accountName.trim(),
      });
      await refresh();
      setSaved(true);
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("bankDetails.saveErrorFallback")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("bankDetails.title")}</Text>
        <View style={{ width: 22 }} />
      </View>

      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <Text style={styles.hint}>{t("bankDetails.hint")}</Text>

        <Text style={[styles.label, { fontFamily: font("semibold") }]}>{t("bankDetails.bank")}</Text>
        <Pressable style={styles.input} onPress={() => setPickerOpen(true)} disabled={banksLoading}>
          {banksLoading ? (
            <LoadingDots size={4} />
          ) : (
            <Text style={[styles.inputText, !selectedBank && styles.placeholderText]}>
              {selectedBank?.name ?? t("bankDetails.selectBank")}
            </Text>
          )}
          <Ionicons name="chevron-down" size={16} color={COLORS.slate} />
        </Pressable>

        <Text style={[styles.label, { fontFamily: font("semibold") }]}>{t("bankDetails.accountNumber")}</Text>
        <TextInput
          style={[styles.input, { fontFamily: font("regular") }]}
          value={accountNumber}
          onChangeText={setAccountNumber}
          keyboardType="number-pad"
          placeholder={t("bankDetails.accountNumberPlaceholder")}
          placeholderTextColor="#9AA6B2"
        />

        <Text style={[styles.label, { fontFamily: font("semibold") }]}>{t("bankDetails.accountName")}</Text>
        <TextInput
          style={[styles.input, { fontFamily: font("regular") }]}
          value={accountName}
          onChangeText={setAccountName}
          placeholder={t("bankDetails.accountNamePlaceholder")}
          placeholderTextColor="#9AA6B2"
        />

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable style={[styles.button, (!canSave || saving) && styles.buttonDisabled]} onPress={save} disabled={!canSave || saving}>
          {saving ? (
            <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
          ) : (
            <Text style={[styles.buttonText, { fontFamily: font("bold") }]}>{t("bankDetails.save")}</Text>
          )}
        </Pressable>
        {saved && <Text style={styles.savedText}>{t("bankDetails.saved")}</Text>}
      </KeyboardAvoidingView>

      <Modal visible={pickerOpen} animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View style={[styles.container, { paddingTop: insets.top }]}>
          <View style={styles.header}>
            <Pressable onPress={() => setPickerOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={22} color={COLORS.navy} />
            </Pressable>
            <Text style={[styles.headerTitle, { fontFamily: font("bold") }]}>{t("bankDetails.selectBank")}</Text>
            <View style={{ width: 22 }} />
          </View>
          <FlatList
            data={banks}
            keyExtractor={(b) => String(b.id)}
            renderItem={({ item }) => (
              <Pressable
                style={styles.bankRow}
                onPress={() => {
                  setBankCode(String(item.id));
                  setPickerOpen(false);
                }}
              >
                <Text style={styles.bankRowText}>{item.name}</Text>
                {String(item.id) === bankCode && <Ionicons name="checkmark" size={18} color={COLORS.amber} />}
              </Pressable>
            )}
          />
        </View>
      </Modal>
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
  hint: { color: COLORS.slate, fontSize: 12.5, lineHeight: 18, marginBottom: 20 },
  label: { color: COLORS.slate, fontSize: 12, fontFamily: FONT.semibold, marginBottom: 8 },
  input: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    color: COLORS.navy,
    fontSize: 15,
    marginBottom: 16,
  },
  inputText: { color: COLORS.navy, fontSize: 15 },
  placeholderText: { color: "#9AA6B2" },
  error: { color: COLORS.red, fontSize: 13, marginBottom: 12 },
  savedText: { color: COLORS.green, fontSize: 13, textAlign: "center", marginTop: 12 },
  button: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
  bankRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  bankRowText: { color: COLORS.navy, fontSize: 14.5 },
});
