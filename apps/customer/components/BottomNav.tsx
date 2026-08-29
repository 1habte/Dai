import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

const COLORS = { amber: "#FE5601", inactive: "#9AA6B2", white: "#FFFFFF", border: "#E4E7EB" };

type Tab = "home" | "orders" | "wallet" | "profile";

export function BottomNav({ active }: { active: Tab }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
      <Pressable style={styles.item} onPress={() => router.push("/")}>
        <Ionicons
          name={active === "home" ? "home" : "home-outline"}
          size={22}
          color={active === "home" ? COLORS.amber : COLORS.inactive}
        />
        <Text style={[styles.label, active === "home" && styles.labelActive]}>Home</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => router.push("/orders")}>
        <Ionicons
          name={active === "orders" ? "clipboard" : "clipboard-outline"}
          size={22}
          color={active === "orders" ? COLORS.amber : COLORS.inactive}
        />
        <Text style={[styles.label, active === "orders" && styles.labelActive]}>My Orders</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => router.push("/wallet")}>
        <Ionicons
          name={active === "wallet" ? "wallet" : "wallet-outline"}
          size={22}
          color={active === "wallet" ? COLORS.amber : COLORS.inactive}
        />
        <Text style={[styles.label, active === "wallet" && styles.labelActive]}>Wallet</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => router.push("/profile")}>
        <Ionicons
          name={active === "profile" ? "person" : "person-outline"}
          size={22}
          color={active === "profile" ? COLORS.amber : COLORS.inactive}
        />
        <Text style={[styles.label, active === "profile" && styles.labelActive]}>Profile</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  item: { alignItems: "center", gap: 3 },
  label: { fontSize: 10, fontWeight: "600", color: COLORS.inactive },
  labelActive: { color: COLORS.amber, fontWeight: "700" },
});
