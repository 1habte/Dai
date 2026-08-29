import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSession } from "../context/session";

const COLORS = { amber: "#F9A11D", inactive: "#9AA6B2", white: "#FFFFFF", border: "#E4E7EB" };

type Tab = "home" | "orders" | "wallet" | "profile";

export function BottomNav({ active }: { active: Tab }) {
  const { signOut } = useSession();

  return (
    <View style={styles.bar}>
      <Pressable style={styles.item} onPress={() => router.push("/")}>
        <Ionicons
          name={active === "home" ? "home" : "home-outline"}
          size={22}
          color={active === "home" ? COLORS.amber : COLORS.inactive}
        />
        <Text style={[styles.label, active === "home" && styles.labelActive]}>Home</Text>
      </Pressable>

      <View style={styles.item}>
        <Ionicons name="clipboard-outline" size={22} color={COLORS.inactive} />
        <Text style={styles.label}>My Orders</Text>
      </View>

      <Pressable style={styles.item} onPress={() => router.push("/wallet")}>
        <Ionicons
          name={active === "wallet" ? "wallet" : "wallet-outline"}
          size={22}
          color={active === "wallet" ? COLORS.amber : COLORS.inactive}
        />
        <Text style={[styles.label, active === "wallet" && styles.labelActive]}>Wallet</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={signOut}>
        <Ionicons name="person-outline" size={22} color={COLORS.inactive} />
        <Text style={styles.label}>Profile</Text>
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
