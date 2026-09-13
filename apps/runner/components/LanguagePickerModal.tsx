import { COLORS, RADIUS, FONT } from "../lib/theme";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useLanguage } from "../context/language";
import { useAppFont } from "../lib/useAppFont";
import type { Language } from "../lib/i18n";

const OPTIONS: { code: Language; label: string; fontFamily?: string }[] = [
  { code: "en", label: "English" },
  { code: "am", label: "አማርኛ", fontFamily: "NotoSansEthiopic_700Bold" },
];

export function LanguagePickerModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const font = useAppFont();
  const { language, setLanguage } = useLanguage();

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={[styles.title, { fontFamily: font("extrabold") }]}>{t("profile.language")}</Text>
          <View style={styles.list}>
            {OPTIONS.map((opt) => {
              const active = language === opt.code;
              return (
                <Pressable
                  key={opt.code}
                  style={[styles.row, active && styles.rowActive]}
                  onPress={() => {
                    setLanguage(opt.code);
                    onClose();
                  }}
                >
                  <Text
                    style={[
                      styles.rowLabel,
                      { fontFamily: opt.fontFamily ?? font("semibold") },
                      active && styles.rowLabelActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {active && <Ionicons name="checkmark-circle" size={20} color={COLORS.amber} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(24,24,24,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.cream,
    borderRadius: 22,
    padding: 20,
  },
  title: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold, marginBottom: 14 },
  list: { gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: COLORS.bg,
  },
  rowActive: { borderColor: COLORS.amber, backgroundColor: COLORS.amberSoft },
  rowLabel: { color: COLORS.navy, fontSize: 15 },
  rowLabelActive: { color: COLORS.navy },
});
