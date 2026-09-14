import { COLORS, RADIUS, FONT } from "../lib/theme";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

// A single tap on a bubble opens this instead of requiring a long-press —
// Telegram-style, but tap rather than hold since that read as unresponsive
// on a phone (see chat screen for the per-attachment-type tap targets that
// route here).
export function MessageActionsModal({
  visible,
  canCopy,
  canDelete,
  copyLabel,
  deleteLabel,
  onCopy,
  onDelete,
  onClose,
}: {
  visible: boolean;
  canCopy: boolean;
  canDelete: boolean;
  copyLabel: string;
  deleteLabel: string;
  onCopy: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          {canCopy && (
            <Pressable style={styles.row} onPress={onCopy}>
              <Ionicons name="copy-outline" size={18} color={COLORS.navy} />
              <Text style={styles.rowText}>{copyLabel}</Text>
            </Pressable>
          )}
          {canCopy && canDelete && <View style={styles.divider} />}
          {canDelete && (
            <Pressable style={styles.row} onPress={onDelete}>
              <Ionicons name="trash-outline" size={18} color={COLORS.red} />
              <Text style={[styles.rowText, styles.rowTextDanger]}>{deleteLabel}</Text>
            </Pressable>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(24,24,24,0.35)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  sheet: {
    width: "100%",
    maxWidth: 280,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 15, paddingHorizontal: 18 },
  rowText: { color: COLORS.navy, fontSize: 14.5, fontFamily: FONT.semibold },
  rowTextDanger: { color: COLORS.red },
  divider: { height: 1, backgroundColor: COLORS.border },
});
