import { COLORS, SHADOW, FONT } from "../../lib/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { SOCKET_EVENTS, type ErrandStatusUpdate } from "@runnr/types";
import { BottomNav } from "../../components/BottomNav";
import { HomeSkeleton } from "../../components/HomeSkeleton";
import { HeroCarousel, type HeroSlide } from "../../components/HeroCarousel";
import {
  PILLARS,
  type Pillar,
  type ErrandStatus,
  type ErrandSummary,
  type ErrandDetail,
  ACTIVE_ERRAND_STATUSES,
  listMyErrands,
  getErrand,
  cancelErrand,
  verifyErrandPayment,
  routeForSearch,
} from "../../lib/errands";
import { Business, listBusinesses } from "../../lib/businesses";
import { listAddresses } from "../../lib/addresses";
import { getSocket } from "../../lib/socket";
import { ConfirmModal } from "../../components/ConfirmModal";
import { LoadingDots } from "../../components/LoadingDots";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";
import { readCache, writeCache } from "../../lib/cache";

const BUSINESSES_CACHE_KEY = "home_businesses";
const ACTIVE_SUMMARY_CACHE_KEY = "home_active_summary";
const PRIMARY_ADDRESS_CACHE_KEY = "home_primary_address";

const VEHICLE_LABEL_KEY: Record<string, string> = {
  motorbike: "tracking.vehicleMotorbike",
  bicycle: "tracking.vehicleBicycle",
  on_foot: "tracking.vehicleOnFoot",
  car: "tracking.vehicleCar",
};

// Statuses that still count as "matched" for the purpose of the Home panel
// — separate from ACTIVE_ERRAND_STATUSES (which also covers "still
// searching"). Anything past requested/escrow_held has a runner on it.
const MATCHED_STATUSES: ErrandStatus[] = ACTIVE_ERRAND_STATUSES.filter(
  (s) => s !== "requested" && s !== "escrow_held",
);

const DISMISSED_ERRAND_KEY = "dai:home-dismissed-errand";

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

// The exact "finding an envoy" treatment from the old post-request screen —
// kept identical (same rings, same bicycle mark) since the user specifically
// liked it, just now living on Home instead of a separate route.
function RadarPulse() {
  const rings = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loops = rings.map((ring, i) =>
      Animated.loop(
        Animated.sequence([
          // Animated.loop replays this sequence without resetting the value
          // in between — by the second iteration the ring is already at 1,
          // so animating "to 1" again was a no-op, which read as the pulse
          // playing once and then just stopping.
          Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
          Animated.delay(i * 550),
          Animated.timing(ring, { toValue: 1, duration: 1650, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [rings]);

  return (
    <View style={styles.radarWrap}>
      {rings.map((ring, i) => (
        <Animated.View
          key={i}
          style={[
            styles.radarRing,
            {
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
            },
          ]}
        />
      ))}
      <View style={styles.radarCircle}>
        <Ionicons name="bicycle" size={34} color={COLORS.white} />
      </View>
    </View>
  );
}

const SPARKLE_POSITIONS = [
  { top: -6, left: -18 },
  { top: -14, right: -10 },
  { bottom: 2, left: -26 },
  { bottom: -12, right: -20 },
];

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
  const [activeSummary, setActiveSummary] = useState<ErrandSummary | null>(null);
  const [activeDetail, setActiveDetail] = useState<ErrandDetail | null>(null);
  // Both start false and only ever flip to true — Home used to render the
  // browse UI (or "Add a delivery address") immediately, THEN swap to the
  // real active-order/address state once these two independent fetches
  // resolved, which looked like the wrong screen flashing before the right
  // one loaded. Gating first render on both, once, avoids that without
  // re-showing a loading state on every later refocus.
  const [activeChecked, setActiveChecked] = useState(false);
  const [addressChecked, setAddressChecked] = useState(false);
  const initialReady = activeChecked && addressChecked;
  // Once matched, "Continue Browsing" lets the user step away from the
  // takeover panel without cancelling anything — persisted per errand id so
  // it stays dismissed across app restarts, but a brand new request (a
  // different id) always shows fresh.
  const [dismissedErrandId, setDismissedErrandId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(DISMISSED_ERRAND_KEY).then((id) => {
      if (id) setDismissedErrandId(id);
    });
  }, []);

  function dismissActivePanel(errandId: string) {
    setDismissedErrandId(errandId);
    AsyncStorage.setItem(DISMISSED_ERRAND_KEY, errandId);
  }

  // Shows last-known data instantly on mount instead of the full skeleton —
  // the real fetches below still run right after and silently replace it
  // (and refresh the cache) once they resolve. Same pattern as Wallet/
  // Orders/Jobs, which is what made those feel instant on reopen.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      readCache<Business[]>(BUSINESSES_CACHE_KEY),
      readCache<ErrandSummary | null>(ACTIVE_SUMMARY_CACHE_KEY),
      readCache<string | null>(PRIMARY_ADDRESS_CACHE_KEY),
    ]).then(([cachedBusinesses, cachedActiveSummary, cachedPrimaryAddress]) => {
      if (cancelled) return;
      if (cachedBusinesses) setBusinesses(cachedBusinesses);
      if (cachedActiveSummary !== null) {
        setActiveSummary(cachedActiveSummary);
        setActiveChecked(true);
      }
      if (cachedPrimaryAddress !== null) {
        setPrimaryAddress(cachedPrimaryAddress);
        setAddressChecked(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadBusinesses = useCallback(() => {
    return listBusinesses()
      .then((list) => {
        setBusinesses(list);
        writeCache(BUSINESSES_CACHE_KEY, list);
      })
      .catch(() => setBusinesses([]));
  }, []);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  // Surfaces whatever's currently in progress right on Home, taking over the
  // whole screen (below DELIVER TO) while it's active — a request still
  // being matched to an envoy isn't really an "order" yet, so this is the
  // most visible place to track it until then. Once matched, the user can
  // dismiss it back to normal browsing (see dismissActivePanel) — Orders and
  // its badge are the persistent way to find it again from there.
  const loadActiveSummary = useCallback(() => {
    return listMyErrands()
      .then((list) => {
        const found = list.find((e) => ACTIVE_ERRAND_STATUSES.includes(e.status)) ?? null;
        setActiveSummary(found);
        writeCache(ACTIVE_SUMMARY_CACHE_KEY, found);
      })
      .catch(() => setActiveSummary(null))
      .finally(() => setActiveChecked(true));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadActiveSummary();
    }, [loadActiveSummary]),
  );

  // Full detail (needed for the envoy's name/phone/vehicle/rating once
  // assigned) isn't in the summary list above — fetched separately and kept
  // live via the same poll+socket pattern the tracking screen itself uses.
  const activeErrandId = activeSummary?.id ?? null;
  // Read inside poll() below instead of restarting the join/poll effect on
  // every status change — this just needs whatever the latest status was.
  const activeStatusRef = useRef(activeSummary?.status);
  useEffect(() => {
    activeStatusRef.current = activeSummary?.status;
  }, [activeSummary?.status]);

  useEffect(() => {
    if (!activeErrandId) {
      setActiveDetail(null);
      return;
    }
    const errandId = activeErrandId;
    let cancelled = false;
    const socket = getSocket();
    socket.emit("errand:join", errandId);

    async function poll() {
      try {
        // Still waiting on Chapa's checkout — actively re-verify with Chapa
        // instead of just re-reading our own (unchanged) stored state. The
        // webhook that's supposed to do this has proven unreliable, so
        // without this a stuck payment could sit in escrow_held
        // indefinitely with the UI silently polling nothing new.
        const detail =
          activeStatusRef.current === "escrow_held" ? await verifyErrandPayment(errandId) : await getErrand(errandId);
        if (cancelled) return;
        setActiveDetail(detail);
        // ActiveErrandPanel's status badge reads activeSummary.status, not
        // activeDetail.status — without this, a payment that verify() just
        // resolved wouldn't show as resolved until the next focus-triggered
        // listMyErrands() refetch.
        setActiveSummary((prev) => (prev && prev.id === errandId && prev.status !== detail.status ? { ...prev, status: detail.status } : prev));
      } catch {
        // Try again next tick or on the next socket push.
      }
    }
    poll();
    const timer = setInterval(poll, 4000);

    function onStatus(update: ErrandStatusUpdate) {
      if (update.errandId === errandId) poll();
    }
    socket.on(SOCKET_EVENTS.ERRAND_STATUS, onStatus);

    return () => {
      cancelled = true;
      clearInterval(timer);
      socket.off(SOCKET_EVENTS.ERRAND_STATUS, onStatus);
    };
  }, [activeErrandId]);

  // Re-fetches on every focus (not just on mount) so picking a new primary
  // address on the Saved Addresses screen shows up here the moment you come
  // back, rather than only after a full app restart.
  const loadPrimaryAddress = useCallback(() => {
    return listAddresses()
      .then((addresses) => {
        const primary =
          addresses.find((a) => a.isPrimary) ??
          addresses.find((a) => a.label.toLowerCase() === "home") ??
          addresses[0];
        const label = primary?.fullLabel ?? null;
        writeCache(PRIMARY_ADDRESS_CACHE_KEY, label);
        setPrimaryAddress(label);
      })
      .catch(() => {
        // No saved addresses yet — the placeholder text covers this.
      })
      .finally(() => setAddressChecked(true));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPrimaryAddress();
    }, [loadPrimaryAddress]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([loadBusinesses(), loadActiveSummary(), loadPrimaryAddress()]);
    setRefreshing(false);
  }

  function runSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    const { pillar, type } = routeForSearch(trimmed);
    router.push({ pathname: "/new-errand", params: { pillar, ...(type ? { type } : {}), query: trimmed } });
  }

  const heroSlides: HeroSlide[] = HERO_SLIDES.map((s) => ({
    headline: t(s.headlineKey),
    onPress: s.onPress,
  }));

  // While a request is active, this header should show where THAT request
  // is actually headed, not the saved/default address — those two are often
  // different (a one-off delivery address vs. "Home"), and showing the
  // wrong one here reads as a bug even though it was always just the
  // account-wide default.
  const activeDropoffLabel = activeDetail?.stops.find((s) => s.type === "dropoff")?.label ?? null;

  if (!initialReady) {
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
              {activeSummary ? (activeDropoffLabel ?? t("common.loading")) : (primaryAddress ?? t("home.addDeliveryAddress"))}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.slate} />
        </Pressable>

        {!activeSummary && (
          <View style={styles.searchBar}>
            <Pressable onPress={runSearch} hitSlop={8} disabled={!query.trim()}>
              <Ionicons name="search-outline" size={17} color={COLORS.slate} />
            </Pressable>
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
        )}
      </Animated.View>

      {activeSummary && activeSummary.id !== dismissedErrandId ? (
        <ActiveErrandPanel
          errandId={activeSummary.id}
          status={activeSummary.status}
          detail={activeDetail}
          onCancelled={() => setActiveSummary(null)}
          onDismiss={() => dismissActivePanel(activeSummary.id)}
        />
      ) : (
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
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
      )}

      <BottomNav active="home" />
    </View>
  );
}

// Takes over the whole screen below DELIVER TO while a request is active —
// FIND/DO/SEND and the hero carousel don't make sense to browse while
// there's already something in flight, the same way Yango/Uber hide their
// normal home screen for the duration of a ride.
// Orders deliberately hides a request until an envoy is assigned (it isn't
// really an "order" yet) — meaning this panel is the ONLY place a still-
// searching request is reachable at all, so the way to cancel it has to live
// here too, not just once an envoy is found.
function ActiveErrandPanel({
  errandId,
  status,
  detail,
  onCancelled,
  onDismiss,
}: {
  errandId: string;
  status: ErrandStatus;
  detail: ErrandDetail | null;
  onCancelled: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const font = useAppFont();
  // Prefers the live-polled/socket-fed `detail.status` once it's arrived —
  // `status` (from the summary list) only ever refreshes when Home regains
  // focus, so an envoy accepting mid-session used to leave this panel stuck
  // showing "still searching" until the user left Home and came back.
  // Falling back to `status` only matters for the brief window before the
  // first detail fetch resolves.
  const effectiveStatus = detail?.status ?? status;
  const isMatched = MATCHED_STATUSES.includes(effectiveStatus);
  const runner = detail?.runner;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  // The reassurance message only makes sense once the wait has actually
  // gone long — showing it immediately alongside "this usually takes less
  // than a minute" read as the app doubting itself before it had any reason
  // to. Resets if a new request starts (a fresh errandId).
  const [showReassurance, setShowReassurance] = useState(false);
  useEffect(() => {
    setShowReassurance(false);
    const timer = setTimeout(() => setShowReassurance(true), 2 * 60 * 1000);
    return () => clearTimeout(timer);
  }, [errandId]);

  async function confirmCancel() {
    setConfirmOpen(false);
    setCancelling(true);
    setCancelError(null);
    try {
      await cancelErrand(errandId);
      onCancelled();
    } catch (err) {
      setCancelError(friendlyErrorMessage(err instanceof Error ? err.message : t("home.cancelErrorFallback")));
      setCancelling(false);
    }
  }

  if (isMatched) {
    return (
      <View style={styles.activePage}>
        <View style={styles.matchedIconWrap}>
          {SPARKLE_POSITIONS.map((pos, i) => (
            <Ionicons key={i} name="sparkles" size={14} color={COLORS.amber} style={[styles.sparkle, pos]} />
          ))}
          <View style={styles.radarCircle}>
            <Ionicons name="checkmark" size={36} color={COLORS.white} />
          </View>
        </View>
        <Text style={[styles.activePageTitle, { fontFamily: font("extrabold") }]}>{t("home.envoyFound")}</Text>
        <Text style={[styles.activePageSubtitle, { fontFamily: font("regular") }]}>
          {t("home.envoyIsOnIt", { name: runner?.user.fullName?.split(" ")[0] ?? t("tracking.yourEnvoyFallback") })}
        </Text>

        {runner ? (
          <View style={styles.envoyCard}>
            {runner.user.photoUrl ? (
              <Image source={{ uri: runner.user.photoUrl }} style={styles.envoyAvatar} />
            ) : (
              <View style={styles.envoyAvatarFallback}>
                <Text style={styles.envoyAvatarText}>{runner.user.fullName?.[0]?.toUpperCase() ?? "R"}</Text>
              </View>
            )}
            <View style={styles.envoyTextCol}>
              <Text style={[styles.envoyName, { fontFamily: font("extrabold") }]} numberOfLines={1}>
                {runner.user.fullName ?? t("tracking.yourEnvoyFallback")}
              </Text>
              <Text style={styles.envoySubtext}>
                {VEHICLE_LABEL_KEY[runner.vehicleType] ? t(VEHICLE_LABEL_KEY[runner.vehicleType]) : runner.vehicleType}
                {" · ★ "}
                {runner.rating.toFixed(1)}
              </Text>
              <Text style={[styles.envoyPhone, { fontFamily: font("semibold") }]}>{runner.user.phone}</Text>
            </View>
            <Pressable
              style={styles.envoyChatButton}
              onPress={() => router.push({ pathname: "/errand/[id]/chat" as never, params: { id: errandId } })}
            >
              <Ionicons name="chatbubble" size={16} color={COLORS.navy} />
            </Pressable>
            <Pressable style={styles.envoyCallButton} onPress={() => Linking.openURL(`tel:${runner.user.phone}`)}>
              <Ionicons name="call" size={16} color={COLORS.white} />
            </Pressable>
          </View>
        ) : (
          <View style={[styles.envoyCard, styles.envoyCardLoading]}>
            <LoadingDots />
          </View>
        )}

        <Pressable
          style={styles.trackButton}
          onPress={() => {
            // Same as "Continue Browsing" — once the user's looking at the
            // dedicated tracking screen, Home should go back to normal
            // browsing instead of showing this same takeover panel again on
            // the next visit to the Home tab.
            onDismiss();
            router.push({ pathname: "/errand/[id]", params: { id: errandId } });
          }}
        >
          <Ionicons name="location-outline" size={18} color={COLORS.white} />
          <Text style={[styles.trackButtonText, { fontFamily: font("bold") }]}>{t("home.trackOrder")}</Text>
        </Pressable>

        <Pressable style={styles.continueBrowsingButton} onPress={onDismiss}>
          <Text style={[styles.continueBrowsingText, { fontFamily: font("semibold") }]}>
            {t("home.continueBrowsing")}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.activePage, styles.searchingPage]}>
      <RadarPulse />
      <Text style={[styles.activePageTitle, { fontFamily: font("extrabold") }]}>{t("home.findingYouAnEnvoy")}</Text>
      <Text style={[styles.activePageSubtitle, { fontFamily: font("regular") }]}>
        {t("home.matchingWithNearbyEnvoy")}
      </Text>

      {showReassurance && (
        <View style={styles.reassuranceBox}>
          <Ionicons name="time-outline" size={18} color={COLORS.amber} />
          <Text style={styles.reassuranceText}>{t("home.stillLooking")}</Text>
        </View>
      )}

      {cancelError && <Text style={styles.cancelErrorText}>{cancelError}</Text>}

      <Pressable style={styles.cancelButton} onPress={() => setConfirmOpen(true)} disabled={cancelling}>
        {cancelling ? (
          <LoadingDots colors={[COLORS.red, COLORS.red, COLORS.red]} />
        ) : (
          <Text style={[styles.cancelButtonText, { fontFamily: font("bold") }]}>{t("common.cancel")}</Text>
        )}
      </Pressable>

      <ConfirmModal
        visible={confirmOpen}
        icon="close-circle-outline"
        title={t("home.cancelConfirmTitle")}
        message={t("home.cancelConfirmMessage")}
        confirmLabel={t("tracking.cancelRequest")}
        danger
        onConfirm={confirmCancel}
        onCancel={() => setConfirmOpen(false)}
      />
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
  activePage: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  searchingPage: { justifyContent: "flex-start", paddingTop: 48 },
  radarWrap: { width: 96, height: 96, alignItems: "center", justifyContent: "center", marginBottom: 24 },
  radarRing: { position: "absolute", width: 96, height: 96, borderRadius: 48, borderWidth: 2, borderColor: COLORS.amber },
  radarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOW.card,
  },
  matchedIconWrap: { marginBottom: 24 },
  sparkle: { position: "absolute" },
  activePageTitle: { color: COLORS.navy, fontSize: 22, fontFamily: FONT.extrabold, marginBottom: 6, textAlign: "center" },
  activePageSubtitle: { color: COLORS.slate, fontSize: 14.5, marginBottom: 24, textAlign: "center" },
  reassuranceBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.amberSoft,
    borderRadius: 14,
    padding: 14,
    width: "100%",
    marginTop: 20,
  },
  reassuranceText: { flex: 1, color: COLORS.navy, fontSize: 12.5, lineHeight: 18 },
  cancelErrorText: { color: COLORS.red, fontSize: 12.5, textAlign: "center", marginTop: 20 },
  cancelButton: {
    marginTop: 20,
    borderWidth: 1.5,
    borderColor: COLORS.red,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 40,
    alignItems: "center",
  },
  cancelButtonText: { color: COLORS.red, fontSize: 14, fontFamily: FONT.bold },
  envoyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 14,
    width: "100%",
    marginBottom: 16,
    ...SHADOW.card,
  },
  envoyCardLoading: { justifyContent: "center", paddingVertical: 22 },
  envoyAvatar: { width: 58, height: 58, borderRadius: 29 },
  envoyAvatarFallback: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  envoyAvatarText: { color: COLORS.white, fontSize: 20, fontFamily: FONT.extrabold },
  envoyTextCol: { flex: 1, minWidth: 0 },
  envoyName: { color: COLORS.navy, fontSize: 16.5, fontFamily: FONT.extrabold },
  envoySubtext: { color: COLORS.slate, fontSize: 12, marginTop: 2 },
  envoyPhone: { color: COLORS.slate, fontSize: 12, marginTop: 1, fontFamily: FONT.semibold },
  envoyChatButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  envoyCallButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.green,
    alignItems: "center",
    justifyContent: "center",
  },
  trackButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 16,
    width: "100%",
  },
  trackButtonText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
  continueBrowsingButton: { marginTop: 14, paddingVertical: 8 },
  continueBrowsingText: { color: COLORS.slate, fontSize: 13.5, fontFamily: FONT.semibold, textAlign: "center" },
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
