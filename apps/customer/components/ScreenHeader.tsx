import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const COLORS = { navy: "#031B35", white: "#FFFFFF", border: "#E4E7EB" };

// Every custom (headerShown: false) screen built its own back-button header
// with a fixed paddingVertical, never accounting for the status bar inset —
// on devices where the OS draws content edge-to-edge, this let the header
// render partly under the status bar and made the back button's actual
// touch target sit above where it visually appeared.
export function ScreenHeader({
  title,
  fallbackHref = "/profile",
}: {
  title: string;
  fallbackHref?: "/profile" | "/";
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallbackHref))}
        hitSlop={10}
      >
        <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
      </Pressable>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={{ width: 22 }} />
    </View>
  );
}

const styles = StyleSheet.create({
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
  headerTitle: { flex: 1, textAlign: "center", color: COLORS.navy, fontSize: 16, fontWeight: "700" },
});
