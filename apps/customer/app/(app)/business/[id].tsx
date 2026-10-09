import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Business, createBusinessOrder, getBusiness } from "../../../lib/businesses";
import { retryErrandPayment } from "../../../lib/errands";
import { listAddresses, SavedAddress } from "../../../lib/addresses";
import { LocationSearchModal, PickedLocation } from "../../../components/LocationSearchModal";
import { LoadingDots } from "../../../components/LoadingDots";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { friendlyErrorMessage } from "../../../lib/errorMessage";
import { useAppFont } from "../../../lib/useAppFont";
import { readCache, writeCache } from "../../../lib/cache";

export default function BusinessDetailScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [dropoff, setDropoff] = useState<PickedLocation | null>(null);
  const [pickingDropoff, setPickingDropoff] = useState(false);
  // Set once a checkout attempt fails — a retry reuses this SAME order
  // instead of calling createBusinessOrder() again, which used to leave the
  // failed attempt behind and could end up with two live orders if a later
  // retry succeeded. Cleared on any cart/dropoff edit below.
  const [failedErrandId, setFailedErrandId] = useState<string | null>(null);

  useEffect(() => {
    setFailedErrandId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quantities, dropoff]);

  useEffect(() => {
    listAddresses()
      .then((addresses) => {
        setSavedAddresses(addresses);
        const home = addresses.find((a) => a.label.toLowerCase() === "home") ?? addresses[0];
        if (home) setDropoff({ lat: home.lat, lng: home.lng, label: home.fullLabel });
      })
      .catch(() => {
        // No saved addresses to default to — the customer just picks one manually.
      });
  }, []);

  // Shows last-known data instantly on mount instead of a blank spinner —
  // load() below still runs right after and silently replaces it (and
  // refreshes the cache) once the real fetch resolves.
  useEffect(() => {
    let cancelled = false;
    readCache<Business>(`business_${id}`).then((cached) => {
      if (!cancelled && cached) {
        setBusiness(cached);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await getBusiness(id);
      setBusiness(data);
      writeCache(`business_${id}`, data);
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("business.loadErrorFallback")));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function setQty(productId: string, qty: number) {
    setQuantities((q) => ({ ...q, [productId]: Math.max(0, qty) }));
  }

  const items = Object.entries(quantities).filter(([, qty]) => qty > 0);
  const total =
    business?.products.reduce((sum, p) => sum + (quantities[p.id] ?? 0) * p.priceEtb, 0) ?? 0;

  async function placeOrder() {
    if (!business || items.length === 0) return;
    if (!dropoff) {
      setError(t("business.setDeliveryLocationError"));
      return;
    }
    setPlacing(true);
    setError(null);
    try {
      const errand = failedErrandId
        ? await retryErrandPayment(failedErrandId)
        : await createBusinessOrder(
            business.id,
            items.map(([productId, quantity]) => ({ productId, quantity })),
            dropoff,
          );
      // The order exists but stays invisible to runners until payment
      // actually completes — see ErrandsService.createBusinessOrder. A
      // sufficient wallet balance settles it immediately server-side
      // (status "held", no checkout needed); otherwise there's a real
      // Chapa checkout to open. If payment couldn't even be initialized,
      // the order is stuck with no way to pay for it — surface that now
      // rather than silently sending the customer to a "Finding an Envoy"
      // screen that will never find anyone. Keep its id around so the NEXT
      // tap retries it instead of creating yet another duplicate.
      if (errand.escrow?.status === "failed") {
        setFailedErrandId(errand.id);
        setError(t("business.paymentInitErrorFallback"));
        setPlacing(false);
        return;
      }
      setFailedErrandId(null);
      // Always shown — even when the wallet covered it instantly and
      // there's no Chapa checkout to open, the customer should still see
      // what happened to their money (that screen shows "Paid from
      // wallet" rather than silently landing on Home with zero
      // confirmation that anything was actually charged).
      router.replace({ pathname: "/payment-review/[id]" as never, params: { id: errand.id } });
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("business.genericError")));
      setPlacing(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={business?.name ?? t("business.shopFallbackTitle")} fallbackHref="/" />

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : error && !business ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[styles.scroll, items.length === 0 && { paddingBottom: 32 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
        >
          {business?.description && <Text style={styles.description}>{business.description}</Text>}
          {business?.addressLabel && (
            <View style={styles.addressRow}>
              <Ionicons name="location-outline" size={14} color={COLORS.slate} />
              <Text style={styles.addressText}>{business.addressLabel}</Text>
            </View>
          )}

          {business?.products.map((product) => (
            <View key={product.id} style={[styles.productCard, !product.inStock && styles.outOfStock]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{product.name}</Text>
                {product.description && (
                  <Text style={styles.productDescription}>{product.description}</Text>
                )}
                <Text style={styles.productPrice}>{product.priceEtb} ETB</Text>
                {!product.inStock && (
                  <Text style={[styles.outOfStockLabel, { fontFamily: font("semibold") }]}>
                    {t("business.outOfStock")}
                  </Text>
                )}
              </View>

              {product.inStock && (
                <View style={styles.stepper}>
                  <Pressable
                    style={styles.stepperButton}
                    onPress={() => setQty(product.id, (quantities[product.id] ?? 0) - 1)}
                  >
                    <Ionicons name="remove" size={16} color={COLORS.navy} />
                  </Pressable>
                  <Text style={styles.stepperValue}>{quantities[product.id] ?? 0}</Text>
                  <Pressable
                    style={styles.stepperButton}
                    onPress={() => setQty(product.id, (quantities[product.id] ?? 0) + 1)}
                  >
                    <Ionicons name="add" size={16} color={COLORS.navy} />
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      )}

      {items.length > 0 && (
        <View style={[styles.footer, { paddingBottom: 20 + insets.bottom }]}>
          <Pressable style={styles.deliverToRow} onPress={() => setPickingDropoff(true)}>
            <Ionicons name="location" size={14} color={COLORS.amber} />
            <Text style={styles.deliverToText} numberOfLines={1}>
              {dropoff ? dropoff.label : t("business.setDeliveryLocation")}
            </Text>
            <Text style={[styles.deliverToChange, { fontFamily: font("bold") }]}>{t("newErrand.change")}</Text>
          </Pressable>
          {error && <Text style={styles.footerError}>{error}</Text>}
          <Pressable style={styles.orderButton} onPress={placeOrder} disabled={placing}>
            {placing ? (
              <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
            ) : (
              <Text style={[styles.orderButtonText, { fontFamily: font("bold") }]}>
                {t("business.placeOrder", { count: items.reduce((n, [, q]) => n + q, 0), total })}
              </Text>
            )}
          </Pressable>
        </View>
      )}

      <LocationSearchModal
        visible={pickingDropoff}
        prompt={t("business.deliverTo")}
        savedAddresses={savedAddresses}
        onCancel={() => setPickingDropoff(false)}
        onConfirm={(result) => {
          setDropoff(result);
          setPickingDropoff(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  errorText: { color: "#DC2626", fontSize: 13, textAlign: "center" },
  scrollArea: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 32 },
  description: { color: COLORS.slate, fontSize: 13, marginBottom: 8, lineHeight: 18 },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 20 },
  addressText: { color: COLORS.slate, fontSize: 12 },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  outOfStock: { opacity: 0.5 },
  productName: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.bold },
  productDescription: { color: COLORS.slate, fontSize: 12, marginTop: 2 },
  productPrice: { color: COLORS.amber, fontSize: 13, fontFamily: FONT.bold, marginTop: 4 },
  outOfStockLabel: { color: "#DC2626", fontSize: 11, fontFamily: FONT.semibold, marginTop: 2 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepperButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.bold, minWidth: 16, textAlign: "center" },
  footer: {
    padding: 20,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerError: { color: "#DC2626", fontSize: 12, marginBottom: 10, textAlign: "center" },
  deliverToRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  deliverToText: { flex: 1, color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.semibold },
  deliverToChange: { color: COLORS.amber, fontSize: 12, fontFamily: FONT.bold },
  orderButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  orderButtonText: { color: COLORS.white, fontSize: 14, fontFamily: FONT.bold },
});
