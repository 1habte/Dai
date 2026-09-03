import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, FONT } from "../lib/theme";

// The shared "big title" header for the four tab roots (Home/Orders/Wallet/
// Profile) — Orders and Profile already hand-rolled this exact same header
// independently; Wallet had none at all. Home keeps its own header since its
// content (location bar + search) is genuinely different, not just styling.
export function TabHeader({ title, right }: { title: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: 20 + insets.top }]}>
      <Text style={styles.title}>{title}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { color: COLORS.navy, fontSize: 19, fontFamily: FONT.extrabold },
});
