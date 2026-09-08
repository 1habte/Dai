import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

type Tab = "home" | "orders" | "wallet" | "profile";

const ROUTES = {
  home: "/",
  orders: "/orders",
  wallet: "/wallet",
  profile: "/profile",
} as const;

export function BottomNav({ active }: { active: Tab }) {
  const insets = useSafeAreaInsets();

  // Home is the only screen that ever sits below another tab in the stack —
  // switching tabs first collapses back to Home (dropping any tab-to-tab
  // history that would otherwise make back step through every tab you've
  // visited) and then pushes the target on top of it. So back from any tab
  // always lands on Home in one step, and back from Home exits the app (the
  // root layout's own back handler does that once there's nothing to pop).
  function go(tab: Tab) {
    if (tab === active) return;
    if (router.canDismiss()) router.dismissTo("/");
    if (tab !== "home") router.push(ROUTES[tab]);
  }

  return (
    <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
      <Pressable style={styles.item} onPress={() => go("home")}>
        <View style={[styles.iconWrap, active === "home" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "home" ? "home" : "home-outline"}
            size={24}
            color={active === "home" ? COLORS.amber : COLORS.muted}
          />
        </View>
        <Text style={[styles.label, active === "home" && styles.labelActive]}>Home</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => go("orders")}>
        <View style={[styles.iconWrap, active === "orders" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "orders" ? "receipt" : "receipt-outline"}
            size={24}
            color={active === "orders" ? COLORS.amber : COLORS.muted}
          />
        </View>
        <Text style={[styles.label, active === "orders" && styles.labelActive]}>Orders</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => go("wallet")}>
        <View style={[styles.iconWrap, active === "wallet" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "wallet" ? "card" : "card-outline"}
            size={24}
            color={active === "wallet" ? COLORS.amber : COLORS.muted}
          />
        </View>
        <Text style={[styles.label, active === "wallet" && styles.labelActive]}>Wallet</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => go("profile")}>
        <View style={[styles.iconWrap, active === "profile" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "profile" ? "person" : "person-outline"}
            size={24}
            color={active === "profile" ? COLORS.amber : COLORS.muted}
          />
        </View>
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
  iconWrap: {
    width: 40,
    height: 32,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: { backgroundColor: "rgba(254,86,1,0.12)" },
  label: { fontSize: 10, fontFamily: FONT.semibold, color: COLORS.muted },
  labelActive: { color: COLORS.amber, fontFamily: FONT.bold },
});
