import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  border: "#E4E7EB",
  red: "#DC2626",
};

export function ConfirmModal({
  visible,
  icon,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string | null;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          {icon && (
            <View style={[styles.iconWrap, danger && styles.iconWrapDanger]}>
              <Ionicons name={icon} size={24} color={danger ? COLORS.red : COLORS.amber} />
            </View>
          )}
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.row}>
            {cancelLabel !== null && (
              <Pressable style={styles.cancelBtn} onPress={onCancel}>
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </Pressable>
            )}
            <Pressable
              style={[styles.confirmBtn, danger && styles.dangerBtn, cancelLabel === null && { flex: 1 }]}
              onPress={onConfirm}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3,27,53,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(254,86,1,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  iconWrapDanger: { backgroundColor: "rgba(220,38,38,0.1)" },
  title: { color: COLORS.navy, fontSize: 18, fontWeight: "800", marginBottom: 8, textAlign: "center" },
  message: { color: COLORS.slate, fontSize: 13.5, lineHeight: 19, textAlign: "center", marginBottom: 22 },
  row: { flexDirection: "row", gap: 10, width: "100%" },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  cancelText: { color: COLORS.slate, fontSize: 14, fontWeight: "700" },
  confirmBtn: {
    flex: 1,
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  dangerBtn: { backgroundColor: COLORS.red },
  confirmText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
});
