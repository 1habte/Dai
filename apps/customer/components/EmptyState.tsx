import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, FONT } from "../lib/theme";

// Orders and Wallet each hand-built their own version of this same
// icon+title+subtitle(+CTA) block with different styling — this is the one
// shared version, usable for any "nothing here yet" moment.
export function EmptyState({
  icon,
  title,
  subtitle,
  ctaLabel,
  onPressCta,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  onPressCta?: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={30} color={COLORS.amber} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      {ctaLabel && onPressCta && (
        <Pressable style={styles.button} onPress={onPressCta}>
          <Text style={styles.buttonText}>{ctaLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", justifyContent: "center", padding: 40 },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.extrabold, marginBottom: 4 },
  subtitle: { color: COLORS.slate, fontSize: 13, textAlign: "center", marginBottom: 20 },
  button: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 28,
  },
  buttonText: { color: COLORS.white, fontSize: 13.5, fontFamily: FONT.bold },
});
