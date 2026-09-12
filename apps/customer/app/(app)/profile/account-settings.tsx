import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { useLanguage } from "../../../context/language";
import type { Language } from "../../../lib/i18n";

const LANGUAGE_OPTIONS: { code: Language; label: string; nativeLabel: string }[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "am", label: "Amharic", nativeLabel: "አማርኛ" },
];

export default function AccountSettingsScreen() {
  const { language, setLanguage } = useLanguage();
  const [pickingLanguage, setPickingLanguage] = useState(false);
  const currentOption = LANGUAGE_OPTIONS.find((o) => o.code === language);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Account Settings" />

      <View style={styles.body}>
        <Pressable style={styles.row} onPress={() => router.push("/profile/change-name" as never)}>
          <Ionicons name="person-outline" size={18} color={COLORS.navy} />
          <Text style={styles.rowLabel}>Change name</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => router.push("/profile/change-phone")}>
          <Ionicons name="call-outline" size={18} color={COLORS.navy} />
          <Text style={styles.rowLabel}>Change phone number</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => setPickingLanguage(true)}>
          <Ionicons name="language-outline" size={18} color={COLORS.navy} />
          <Text style={styles.rowLabel}>Language</Text>
          <Text style={styles.rowValue}>{currentOption?.nativeLabel}</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>

        <Pressable style={styles.row} onPress={() => router.push("/profile/delete-account")}>
          <Ionicons name="trash-outline" size={18} color="#DC2626" />
          <Text style={[styles.rowLabel, styles.dangerLabel]}>Delete account</Text>
          <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
        </Pressable>
      </View>

      <Modal
        visible={pickingLanguage}
        transparent
        animationType="fade"
        onRequestClose={() => setPickingLanguage(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPickingLanguage(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Language</Text>
            {LANGUAGE_OPTIONS.map((option) => {
              const active = option.code === language;
              return (
                <Pressable
                  key={option.code}
                  style={[styles.languageOption, active && styles.languageOptionActive]}
                  onPress={() => {
                    setLanguage(option.code);
                    setPickingLanguage(false);
                  }}
                >
                  <View>
                    <Text style={[styles.languageOptionLabel, active && styles.languageOptionLabelActive]}>
                      {option.nativeLabel}
                    </Text>
                    {option.nativeLabel !== option.label && (
                      <Text style={styles.languageOptionSubLabel}>{option.label}</Text>
                    )}
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={20} color={COLORS.amber} />}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  rowLabel: { flex: 1, color: COLORS.navy, fontSize: 14, fontFamily: FONT.semibold },
  rowValue: { color: COLORS.slate, fontSize: 13, marginRight: 4 },
  dangerLabel: { color: "#DC2626" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24,24,24,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 10,
  },
  modalTitle: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold, padding: 12 },
  languageOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 14,
    padding: 14,
  },
  languageOptionActive: { backgroundColor: "#FDF1EC" },
  languageOptionLabel: { color: COLORS.navy, fontSize: 15, fontFamily: FONT.semibold },
  languageOptionLabelActive: { color: COLORS.amber, fontFamily: FONT.bold },
  languageOptionSubLabel: { color: COLORS.slate, fontSize: 11.5, marginTop: 1 },
});
