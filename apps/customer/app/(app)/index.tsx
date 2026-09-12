import { COLORS, SHADOW, FONT } from "../../lib/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { BottomNav } from "../../components/BottomNav";
import { HomeSkeleton } from "../../components/HomeSkeleton";
import { HeroCarousel, type HeroSlide } from "../../components/HeroCarousel";
import { PILLARS, type Pillar } from "../../lib/errands";
import { Business, listBusinesses } from "../../lib/businesses";
import { listAddresses } from "../../lib/addresses";
import { useAppFont } from "../../lib/useAppFont";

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

const HERO_SLIDES: { headlineKey: string; onPress: () => void }[] = [
  {
    headlineKey: "home.heroFindBuyDeliver",
    onPress: () => router.push({ pathname: "/new-errand", params: { pillar: "find" } }),
  },
  {
    headlineKey: "home.heroShoesPolishing",
    onPress: () =>
      router.push({
        pathname: "/new-errand",
        params: { pillar: "do", type: "service_dropoff" },
      }),
  },
  {
    headlineKey: "home.heroGroceriesMedicine",
    onPress: () => router.push({ pathname: "/new-errand", params: { pillar: "find" } }),
  },
];

function PillarCard({ pillar, onPress }: { pillar: Pillar; onPress: () => void }) {
  const { t } = useTranslation();
  const font = useAppFont();
  const scale = useRef(new Animated.Value(1)).current;

  function pressIn() {
    Animated.spring(scale, { toValue: 0.94, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  }
  function pressOut() {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 10 }).start();
  }

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        style={styles.pillarCard}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
      >
        <View style={styles.pillarMedia}>
          {pillar.image ? (
            <Image source={pillar.image} style={styles.pillarImage} resizeMode="cover" />
          ) : (
            <View style={styles.pillarIconWrap}>
              <Ionicons name={pillar.icon} size={30} color={COLORS.amber} />
            </View>
          )}
        </View>
        <View style={styles.pillarContent}>
          <View style={styles.pillarTextCol}>
            <Text style={[styles.pillarBrandRow, { fontFamily: font("extrabold") }]}>
              Dai{" "}
              <Text style={[styles.pillarWord, { fontFamily: font("extrabold") }]}>
                {t(`pillars.${pillar.key}.word`, pillar.word)}
              </Text>
            </Text>
            <Text style={[styles.pillarTagline, { fontFamily: font("regular") }]} numberOfLines={2}>
              {t(`pillars.${pillar.key}.tagline`, pillar.tagline)}
            </Text>
          </View>
          <View style={styles.pillarArrow}>
            <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const headerAnim = useFadeIn(0);
  const heroAnim = useFadeIn(100);
  const categoriesAnim = useFadeIn(180);
  const [query, setQuery] = useState("");
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [primaryAddress, setPrimaryAddress] = useState<string | null>(null);
  // Only gates the very first render — Home used to flash "Add a delivery
  // address" before the real primary address loaded, then swap. Once
  // checked, later refocuses just update primaryAddress in place.
  const [addressChecked, setAddressChecked] = useState(false);

  useEffect(() => {
    listBusinesses()
      .then(setBusinesses)
      .catch(() => setBusinesses([]));
  }, []);

  // Re-fetches on every focus (not just on mount) so picking a new primary
  // address on the Saved Addresses screen shows up here the moment you come
  // back, rather than only after a full app restart.
  useFocusEffect(
    useCallback(() => {
      listAddresses()
        .then((addresses) => {
          const primary =
            addresses.find((a) => a.isPrimary) ??
            addresses.find((a) => a.label.toLowerCase() === "home") ??
            addresses[0];
          setPrimaryAddress(primary?.fullLabel ?? null);
        })
        .catch(() => {
          // No saved addresses yet — the placeholder text covers this.
        })
        .finally(() => setAddressChecked(true));
    }, []),
  );

  function runSearch() {
    if (!query.trim()) return;
    router.push({ pathname: "/new-errand", params: { pillar: "find", query: query.trim() } });
  }

  const heroSlides: HeroSlide[] = HERO_SLIDES.map((s) => ({
    headline: t(s.headlineKey),
    onPress: s.onPress,
  }));

  if (!addressChecked) {
    return <HomeSkeleton />;
  }

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.fixedHeader, headerAnim, { paddingTop: 20 + insets.top }]}>
        <Pressable style={styles.locationBar} onPress={() => router.push("/profile/address")}>
          <Ionicons name="location" size={18} color={COLORS.amber} />
          <View style={styles.locationTextCol}>
            <Text style={[styles.locationLabel, { fontFamily: font("regular") }]}>{t("home.deliverTo")}</Text>
            <Text style={[styles.locationValue, { fontFamily: font("bold") }]} numberOfLines={1}>
              {primaryAddress ?? t("home.addDeliveryAddress")}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.slate} />
        </Pressable>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color={COLORS.slate} />
          <TextInput
            style={[styles.searchInput, { fontFamily: font("regular") }]}
            placeholder={t("home.searchPlaceholder")}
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

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View style={heroAnim}>
          <HeroCarousel slides={heroSlides} />
        </Animated.View>

        {businesses.length > 0 && (
          <Animated.View style={categoriesAnim}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { fontFamily: font("bold") }]}>{t("home.shopsNearYou")}</Text>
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

        <View>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { fontFamily: font("bold") }]}>{t("home.whatDoYouNeedDone")}</Text>
          </View>

          <View style={styles.pillarList}>
            {PILLARS.map((pillar) => (
              <PillarCard
                key={pillar.key}
                pillar={pillar}
                onPress={() => router.push({ pathname: "/new-errand", params: { pillar: pillar.key } })}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      <BottomNav active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  fixedHeader: { paddingHorizontal: 20, backgroundColor: COLORS.bg },
  scrollArea: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 12 },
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
  locationValue: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.bold },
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
  sectionTitle: { color: COLORS.navy, fontSize: 15, fontFamily: FONT.bold },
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
  shopName: { color: COLORS.navy, fontSize: 10, fontFamily: FONT.semibold, textAlign: "center" },
  pillarList: { gap: 14, marginBottom: 16 },
  pillarCard: {
    flexDirection: "row",
    height: 136,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    overflow: "hidden",
    ...SHADOW.heavy,
  },
  pillarMedia: {
    width: 128,
    height: "100%",
    backgroundColor: COLORS.bg,
  },
  pillarImage: { width: "100%", height: "100%" },
  pillarIconWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(242,43,29,0.1)",
  },
  pillarContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
  },
  pillarTextCol: { flex: 1 },
  pillarBrandRow: { color: COLORS.navy, fontSize: 15, fontFamily: FONT.extrabold, letterSpacing: 0.3 },
  pillarWord: { color: COLORS.amber, fontSize: 15, fontFamily: FONT.extrabold },
  pillarTagline: { color: COLORS.slate, fontSize: 12.5, fontFamily: FONT.regular, marginTop: 4 },
  pillarArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
