import { useEffect } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

const COLORS = { amber: "#FE5601", inactive: "#9AA6B2", white: "#FFFFFF", border: "#E4E7EB" };

type Tab = "home" | "orders" | "wallet" | "profile";

export function BottomNav({ active }: { active: Tab }) {
  const insets = useSafeAreaInsets();

  // Tab switches use replace, not push — otherwise every tap piles another
  // entry onto the stack (Home, Orders, Home, Profile...), so the hardware
  // back button has to unwind through your whole tab-switching history
  // instead of behaving like a tab bar.
  //
  // On top of that, this only intercepts the back button while sitting on a
  // tab's root screen (BottomNav is never rendered on pushed sub-screens
  // like Address or Order Tracking, so backing out of those still works
  // normally): from any non-Home tab, back goes to Home; from Home, back
  // falls through to the default behavior, which minimizes the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (active !== "home") {
        router.replace("/");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [active]);

  return (
    <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
      <Pressable style={styles.item} onPress={() => router.replace("/")}>
        <View style={[styles.iconWrap, active === "home" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "home" ? "home" : "home-outline"}
            size={24}
            color={active === "home" ? COLORS.amber : COLORS.inactive}
          />
        </View>
        <Text style={[styles.label, active === "home" && styles.labelActive]}>Home</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => router.replace("/orders")}>
        <View style={[styles.iconWrap, active === "orders" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "orders" ? "receipt" : "receipt-outline"}
            size={24}
            color={active === "orders" ? COLORS.amber : COLORS.inactive}
          />
        </View>
        <Text style={[styles.label, active === "orders" && styles.labelActive]}>Orders</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => router.replace("/wallet")}>
        <View style={[styles.iconWrap, active === "wallet" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "wallet" ? "card" : "card-outline"}
            size={24}
            color={active === "wallet" ? COLORS.amber : COLORS.inactive}
          />
        </View>
        <Text style={[styles.label, active === "wallet" && styles.labelActive]}>Wallet</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => router.replace("/profile")}>
        <View style={[styles.iconWrap, active === "profile" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "profile" ? "person" : "person-outline"}
            size={24}
            color={active === "profile" ? COLORS.amber : COLORS.inactive}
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
  label: { fontSize: 10, fontWeight: "600", color: COLORS.inactive },
  labelActive: { color: COLORS.amber, fontWeight: "700" },
});
