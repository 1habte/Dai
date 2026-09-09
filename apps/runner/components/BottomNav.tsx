import { COLORS, FONT } from "../lib/theme";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

type Tab = "home" | "jobs" | "profile";

const ROUTES: Record<Tab, string> = {
  home: "/",
  jobs: "/jobs",
  profile: "/profile",
};

export function BottomNav({ active }: { active: Tab }) {
  const insets = useSafeAreaInsets();

  // Same "always collapse through Home" back-stack rule as the customer
  // app's BottomNav — switching tabs shouldn't pile up an ever-growing
  // history to step back through.
  function go(tab: Tab) {
    if (tab === active) return;
    if (router.canDismiss()) router.dismissTo("/");
    if (tab !== "home") router.push(ROUTES[tab] as never);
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

      <Pressable style={styles.item} onPress={() => go("jobs")}>
        <View style={[styles.iconWrap, active === "jobs" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "jobs" ? "briefcase" : "briefcase-outline"}
            size={24}
            color={active === "jobs" ? COLORS.amber : COLORS.muted}
          />
        </View>
        <Text style={[styles.label, active === "jobs" && styles.labelActive]}>Jobs</Text>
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
  iconWrapActive: { backgroundColor: "rgba(242,43,29,0.12)" },
  label: { fontSize: 10, fontFamily: FONT.semibold, color: COLORS.muted },
  labelActive: { color: COLORS.amber, fontFamily: FONT.bold },
});
