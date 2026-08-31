import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav } from "../../components/BottomNav";
import { HeroCarousel, type HeroSlide } from "../../components/HeroCarousel";
import { useSession } from "../../context/session";
import { PILLARS, type Pillar } from "../../lib/errands";
import { Business, listBusinesses } from "../../lib/businesses";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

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

const HERO_SLIDES: HeroSlide[] = [
  {
    icon: "flash-outline",
    headline: "We find it.\nWe buy it.\nWe deliver it.",
    ctaLabel: "Order Now",
    onPress: () => router.push({ pathname: "/new-errand", params: { pillar: "find" } }),
  },
  {
    icon: "sparkles-outline",
    headline: "Shoes need polishing?\nWe'll handle it.",
    ctaLabel: "Get Started",
    onPress: () =>
      router.push({
        pathname: "/new-errand",
        params: { pillar: "do", type: "service_dropoff" },
      }),
  },
  {
    icon: "basket-outline",
    headline: "Need groceries or\nmedicine fast?",
    ctaLabel: "Order Now",
    onPress: () => router.push({ pathname: "/new-errand", params: { pillar: "find" } }),
  },
];

function PillarCard({ pillar, onPress }: { pillar: Pillar; onPress: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;

  function pressIn() {
    Animated.spring(scale, { toValue: 0.94, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  }
  function pressOut() {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 10 }).start();
  }

  return (
    <Animated.View style={[styles.pillarCardWrap, { transform: [{ scale }] }]}>
      <Pressable
        style={styles.pillarCard}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
      >
        <View style={styles.pillarIconWrap}>
          <Ionicons name={pillar.icon} size={24} color={COLORS.amber} />
        </View>
        <Text style={styles.pillarBrand}>RUNNR</Text>
        <Text style={styles.pillarWord}>{pillar.word}</Text>
      </Pressable>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useSession();
  const headerAnim = useFadeIn(0);
  const heroAnim = useFadeIn(100);
  const categoriesAnim = useFadeIn(180);
  const ctaAnim = useFadeIn(260);
  const [query, setQuery] = useState("");
  const [businesses, setBusinesses] = useState<Business[]>([]);

  useEffect(() => {
    listBusinesses()
      .then(setBusinesses)
      .catch(() => setBusinesses([]));
  }, []);

  function runSearch() {
    if (!query.trim()) return;
    router.push({ pathname: "/new-errand", params: { pillar: "find", query: query.trim() } });
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: 20 + insets.top }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={headerAnim}>
          <Pressable
            style={styles.locationBar}
            onPress={() => !profile?.address && router.push("/profile/address")}
          >
            <Ionicons name="location" size={18} color={COLORS.amber} />
            <View style={styles.locationTextCol}>
              <Text style={styles.locationLabel}>DELIVER TO</Text>
              <Text style={styles.locationValue}>
                {profile?.address ?? "Add your delivery address"}
              </Text>
            </View>
            {!profile?.address && <Ionicons name="chevron-forward" size={16} color={COLORS.slate} />}
          </Pressable>

          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={17} color={COLORS.slate} />
            <TextInput
              style={styles.searchInput}
              placeholder="What do you need?"
              placeholderTextColor="#9AA6B2"
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={runSearch}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <Ionicons name="close-circle" size={17} color="#C7CDD3" />
              </Pressable>
            )}
          </View>
        </Animated.View>

        <Animated.View style={heroAnim}>
          <HeroCarousel slides={HERO_SLIDES} />
        </Animated.View>

        {businesses.length > 0 && (
          <Animated.View style={categoriesAnim}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Shops near you</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.shopRail}
            >
              {businesses.map((b) => (
                <Pressable
                  key={b.id}
                  style={styles.shopCard}
                  onPress={() => router.push({ pathname: "/business/[id]", params: { id: b.id } })}
                >
                  <View style={styles.shopIconWrap}>
                    <Ionicons name="storefront-outline" size={22} color={COLORS.navy} />
                  </View>
                  <Text style={styles.shopName} numberOfLines={1}>
                    {b.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Animated.View>
        )}

        <Animated.View style={categoriesAnim}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>What do you need done?</Text>
          </View>

          <View style={styles.pillarRow}>
            {PILLARS.map((pillar) => (
              <PillarCard
                key={pillar.key}
                pillar={pillar}
                onPress={() => router.push({ pathname: "/new-errand", params: { pillar: pillar.key } })}
              />
            ))}
          </View>
        </Animated.View>

        <Animated.View style={ctaAnim}>
          <Pressable
            style={styles.requestButton}
            onPress={() => router.push({ pathname: "/new-errand", params: { pillar: "find" } })}
          >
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
    paddingVertical: 4,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 13,
    paddingVertical: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: { color: COLORS.navy, fontSize: 15, fontWeight: "700" },
  shopRail: { gap: 14, paddingBottom: 4, marginBottom: 16 },
  shopCard: { width: 72, alignItems: "center", gap: 6 },
  shopIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  shopName: { color: COLORS.navy, fontSize: 10, fontWeight: "600", textAlign: "center" },
  pillarRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  pillarCardWrap: { flex: 1 },
  pillarCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingVertical: 20,
    gap: 4,
    shadowColor: "#0B1B2B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  pillarIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "rgba(254,86,1,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  pillarBrand: { color: COLORS.navy, fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  pillarWord: { color: COLORS.amber, fontSize: 17, fontWeight: "800" },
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
