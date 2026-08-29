import { useEffect, useRef } from "react";
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { BottomNav } from "../../components/BottomNav";
import { ErrandType } from "../../lib/errands";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

const CATEGORIES: { icon: keyof typeof Ionicons.glyphMap; label: string; type: ErrandType }[] = [
  { icon: "book-outline", label: "Books", type: "custom_procurement" },
  { icon: "restaurant-outline", label: "Food", type: "custom_procurement" },
  { icon: "color-palette-outline", label: "Cosmetics", type: "custom_procurement" },
  { icon: "document-text-outline", label: "Documents", type: "document_service" },
  { icon: "laptop-outline", label: "Electronics", type: "custom_procurement" },
  { icon: "medical-outline", label: "Medicine", type: "custom_procurement" },
  { icon: "key-outline", label: "Forgotten\nEssentials", type: "forgotten_essentials" },
  { icon: "ellipsis-horizontal", label: "See More", type: "multi_stop" },
];

function useFadeIn(delay: number) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(value, {
      toValue: 1,
      duration: 450,
      delay,
      useNativeDriver: true,
    }).start();
  }, [value, delay]);
  return {
    opacity: value,
    transform: [
      {
        translateY: value.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }),
      },
    ],
  };
}

export default function HomeScreen() {
  const headerAnim = useFadeIn(0);
  const heroAnim = useFadeIn(100);
  const categoriesAnim = useFadeIn(180);
  const ctaAnim = useFadeIn(260);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.topBar, headerAnim]}>
          <Image
            source={require("../../assets/runnr_logo_home.png")}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <View>
            <Ionicons name="notifications-outline" size={22} color={COLORS.navy} />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>2</Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View style={headerAnim}>
          <Pressable style={styles.locationBar}>
            <Ionicons name="location" size={18} color={COLORS.amber} />
            <View style={styles.locationTextCol}>
              <Text style={styles.locationLabel}>Delivering to</Text>
              <Text style={styles.locationValue}>Bole Atlas, House #402</Text>
            </View>
            <Ionicons name="chevron-down" size={16} color={COLORS.slate} />
          </Pressable>

          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={17} color={COLORS.slate} />
            <Text style={styles.searchPlaceholder}>Search for anything...</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.hero, heroAnim]}>
          <View style={styles.heroTextCol}>
            <Text style={styles.heroText}>We find it.{"\n"}We buy it.{"\n"}We deliver it.</Text>
            <Pressable style={styles.heroButton} onPress={() => router.push("/new-errand")}>
              <Text style={styles.heroButtonText}>Order Now</Text>
              <Ionicons name="arrow-forward" size={14} color={COLORS.navy} />
            </Pressable>
          </View>
          <Image
            source={require("../../assets/runnr_runner_holding_box.png")}
            style={styles.heroImage}
            resizeMode="cover"
          />
        </Animated.View>

        <Animated.View style={categoriesAnim}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <Text style={styles.sectionLink}>See All</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRail}
          >
            {CATEGORIES.map((c) => (
              <Pressable
                key={c.label}
                style={styles.categoryCard}
                onPress={() => router.push({ pathname: "/new-errand", params: { type: c.type } })}
              >
                <View style={styles.categoryIconWrap}>
                  <Ionicons name={c.icon} size={22} color={COLORS.navy} />
                </View>
                <Text style={styles.categoryLabel}>{c.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>

        <Animated.View style={ctaAnim}>
          <Pressable style={styles.requestButton} onPress={() => router.push("/new-errand")}>
            <Text style={styles.requestButtonText}>Make a Request</Text>
            <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
          </Pressable>
        </Animated.View>
      </ScrollView>

      <BottomNav active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 12 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  headerLogo: { width: 130, height: 36 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  badgeText: { color: COLORS.white, fontSize: 8, fontWeight: "700" },
  locationBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  locationTextCol: { flex: 1 },
  locationLabel: { color: "#9AA6B2", fontSize: 10 },
  locationValue: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  searchPlaceholder: { color: "#9AA6B2", fontSize: 13 },
  hero: {
    flexDirection: "row",
    alignItems: "stretch",
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 22,
    minHeight: 150,
  },
  heroTextCol: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
  },
  heroText: { color: COLORS.white, fontSize: 17, fontWeight: "700", lineHeight: 23, marginBottom: 14 },
  heroButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  heroButtonText: { color: COLORS.navy, fontSize: 12, fontWeight: "700" },
  heroImage: {
    width: 120,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: { color: COLORS.navy, fontSize: 15, fontWeight: "700" },
  sectionLink: { color: COLORS.amber, fontSize: 12, fontWeight: "600" },
  categoryRail: { gap: 14, paddingBottom: 4, marginBottom: 16 },
  categoryCard: { width: 68, alignItems: "center", gap: 6 },
  categoryIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryLabel: { color: COLORS.navy, fontSize: 10, fontWeight: "600", textAlign: "center" },
  requestButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    marginBottom: 16,
  },
  requestButtonText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
});
