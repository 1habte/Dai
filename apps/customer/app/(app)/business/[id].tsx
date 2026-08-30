import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Business, createBusinessOrder, getBusiness } from "../../../lib/businesses";
import { useSession } from "../../../context/session";
import { LoadingDots } from "../../../components/LoadingDots";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

// No geocoding is wired up anywhere in the project yet — same limitation
// new-errand.tsx accepts for its own dropoff stop.
const ADDIS_ABABA_CENTER = { lat: 9.005, lng: 38.7635 };

export default function BusinessDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    try {
      setError(null);
      setBusiness(await getBusiness(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this business");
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
    if (!profile?.address) {
      setError("Set your delivery address in Profile before ordering.");
      return;
    }
    setPlacing(true);
    setError(null);
    try {
      const errand = await createBusinessOrder(
        business.id,
        items.map(([productId, quantity]) => ({ productId, quantity })),
        { ...ADDIS_ABABA_CENTER, label: profile.address },
      );
      router.replace({ pathname: "/errand/[id]/confirmed", params: { id: errand.id } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setPlacing(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {business?.name ?? "Shop"}
        </Text>
        <View style={{ width: 22 }} />
      </View>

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
          contentContainerStyle={styles.scroll}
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
                {!product.inStock && <Text style={styles.outOfStockLabel}>Out of stock</Text>}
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
        <View style={styles.footer}>
          {error && <Text style={styles.footerError}>{error}</Text>}
          <Pressable style={styles.orderButton} onPress={placeOrder} disabled={placing}>
            {placing ? (
              <LoadingDots colors={[COLORS.white, COLORS.white, COLORS.white]} />
            ) : (
              <Text style={styles.orderButtonText}>
                Place Order ({items.reduce((n, [, q]) => n + q, 0)} items — {total} ETB)
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { flex: 1, textAlign: "center", color: COLORS.navy, fontSize: 16, fontWeight: "700" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  errorText: { color: "#DC2626", fontSize: 13, textAlign: "center" },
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
  productName: { color: COLORS.navy, fontSize: 14, fontWeight: "700" },
  productDescription: { color: COLORS.slate, fontSize: 12, marginTop: 2 },
  productPrice: { color: COLORS.amber, fontSize: 13, fontWeight: "700", marginTop: 4 },
  outOfStockLabel: { color: "#DC2626", fontSize: 11, fontWeight: "600", marginTop: 2 },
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
  stepperValue: { color: COLORS.navy, fontSize: 14, fontWeight: "700", minWidth: 16, textAlign: "center" },
  footer: {
    padding: 20,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerError: { color: "#DC2626", fontSize: 12, marginBottom: 10, textAlign: "center" },
  orderButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  orderButtonText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
});
