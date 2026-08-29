import { useEffect, useRef } from "react";
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BottomNav } from "../../components/BottomNav";

const COLORS = {
  navy: "#1A3755",
  amber: "#F9A11D",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

const CATEGORIES: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: "book-outline", label: "Books" },
  { icon: "restaurant-outline", label: "Food" },
  { icon: "color-palette-outline", label: "Cosmetics" },
  { icon: "document-text-outline", label: "Documents" },
  { icon: "laptop-outline", label: "Electronics" },
  { icon: "medical-outline", label: "Medicine" },
  { icon: "key-outline", label: "Forgotten\nEssentials" },
  { icon: "ellipsis-horizontal", label: "See More" },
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
  const orderAnim = useFadeIn(330);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.topBar, headerAnim]}>
          <Ionicons name="menu-outline" size={24} color={COLORS.navy} />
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
          <Text style={styles.greeting}>Hi, Girum 👋</Text>
          <Text style={styles.greetingSub}>What do you need today?</Text>

          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={17} color={COLORS.slate} />
            <Text style={styles.searchPlaceholder}>Search for anything...</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.hero, heroAnim]}>
          <View style={styles.heroTextCol}>
            <Text style={styles.heroText}>We find it.{"\n"}We buy it.{"\n"}We deliver it.</Text>
            <Pressable style={styles.heroButton}>
              <Text style={styles.heroButtonText}>Order Now</Text>
              <Ionicons name="arrow-forward" size={14} color={COLORS.navy} />
            </Pressable>
          </View>
          <Image
            source={require("../../assets/meliktegna_runner_holding_box.png")}
            style={styles.heroImage}
            resizeMode="cover"
          />
        </Animated.View>

        <Animated.View style={categoriesAnim}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <Text style={styles.sectionLink}>See All</Text>
          </View>

          <View style={styles.categoryGrid}>
            {CATEGORIES.map((c) => (
              <Pressable key={c.label} style={styles.categoryCard}>
                <Ionicons name={c.icon} size={22} color={COLORS.navy} />
                <Text style={styles.categoryLabel}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        <Animated.View style={ctaAnim}>
          <Pressable style={styles.requestButton}>
            <Text style={styles.requestButtonText}>Make a Request</Text>
            <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
          </Pressable>
        </Animated.View>

        <Animated.View style={orderAnim}>
          <Pressable style={styles.orderCard}>
            <View>
              <Text style={styles.orderTitle}>Panadol 500mg</Text>
              <View style={styles.orderMetaRow}>
                <Ionicons name="location-outline" size={12} color="#9AA6B2" />
                <Text style={styles.orderMeta}>Bole, Addis Ababa</Text>
              </View>
            </View>
            <View style={styles.orderStatus}>
              <Text style={styles.orderStatusText}>On The Way</Text>
            </View>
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
  greeting: { color: COLORS.navy, fontSize: 20, fontWeight: "800" },
  greetingSub: { color: COLORS.slate, fontSize: 13, marginTop: 2, marginBottom: 16 },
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
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },
  categoryCard: {
    width: "23%",
    aspectRatio: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 4,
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
  orderCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
  },
  orderTitle: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  orderMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  orderMeta: { color: "#9AA6B2", fontSize: 11 },
  orderStatus: {
    backgroundColor: "#FDF1E0",
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  orderStatusText: { color: COLORS.amber, fontSize: 11, fontWeight: "700" },
});
