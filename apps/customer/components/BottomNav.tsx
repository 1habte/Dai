import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import { ACTIVE_ERRAND_STATUSES, listMyErrands } from "../lib/errands";

type Tab = "home" | "orders" | "profile";

const ROUTES = {
  home: "/",
  orders: "/orders",
  profile: "/profile",
} as const;

const BADGE_POLL_MS = 20000;

export function BottomNav({ active }: { active: Tab }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Self-fetched rather than passed down — BottomNav is mounted fresh on
  // three separate screens (Home, Orders, Profile), and prop-drilling the
  // same count into all three would only drift out of sync with each
  // other's own polling. Fetching it here once keeps it consistent
  // wherever the bar is shown.
  const [activeCount, setActiveCount] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      function poll() {
        listMyErrands()
          .then((list) => {
            if (!cancelled) setActiveCount(list.filter((e) => ACTIVE_ERRAND_STATUSES.includes(e.status)).length);
          })
          .catch(() => {
            // A failed poll just leaves the last known count showing.
          });
      }
      poll();
      const timer = setInterval(poll, BADGE_POLL_MS);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }, []),
  );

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
        <Text style={[styles.label, active === "home" && styles.labelActive]}>{t("nav.home")}</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => go("orders")}>
        <View style={[styles.iconWrap, active === "orders" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "orders" ? "receipt" : "receipt-outline"}
            size={24}
            color={active === "orders" ? COLORS.amber : COLORS.muted}
          />
          {activeCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{activeCount > 9 ? "9+" : activeCount}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.label, active === "orders" && styles.labelActive]}>{t("nav.orders")}</Text>
      </Pressable>

      <Pressable style={styles.item} onPress={() => go("profile")}>
        <View style={[styles.iconWrap, active === "profile" && styles.iconWrapActive]}>
          <Ionicons
            name={active === "profile" ? "person" : "person-outline"}
            size={24}
            color={active === "profile" ? COLORS.amber : COLORS.muted}
          />
        </View>
        <Text style={[styles.label, active === "profile" && styles.labelActive]}>{t("nav.profile")}</Text>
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
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    paddingHorizontal: 3,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  badgeText: { color: COLORS.white, fontSize: 9.5, fontFamily: FONT.extrabold },
});
