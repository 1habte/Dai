import { COLORS, RADIUS, SHADOW, FONT } from "../../lib/theme";
import { useCallback, useEffect, useState } from "react";
import {
  Animated,
  FlatList,
  Image,
  type ImageSourcePropType,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import { BottomNav } from "../../components/BottomNav";
import { TabHeader } from "../../components/TabHeader";
import { EmptyState } from "../../components/EmptyState";
import { LoadingDots } from "../../components/LoadingDots";
import { ConfirmModal } from "../../components/ConfirmModal";
import { useFadeIn } from "../../hooks/useFadeIn";
import { ErrandSummary, ErrandStatus, listMyErrands, removeErrand } from "../../lib/errands";
import { readCache, writeCache } from "../../lib/cache";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

const ORDERS_CACHE_KEY = "orders_list";

// Maps a status to its i18n key suffix (orders.ts) — computed via a
// function of `t`, not a module-level Record, so it re-renders correctly
// when the language changes instead of freezing at whatever was active on
// first import.
const STATUS_KEY: Record<string, string> = {
  requested: "statusRequested",
  escrow_held: "statusEscrowHeld",
  runner_assigned: "statusRunnerAssigned",
  sourcing: "statusSourcing",
  awaiting_customer_approval: "statusAwaitingApproval",
  purchased: "statusPurchased",
  en_route: "statusEnRoute",
  delivered: "statusDelivered",
  completed: "statusCompleted",
  cancelled: "statusCancelled",
  disputed: "statusDisputed",
};

// Same three-way grouping the tracking screen uses for its status pill —
// keeps "what state is this order in" reading consistently across the app.
function statusColor(status: ErrandStatus): string {
  if (status === "cancelled" || status === "disputed") return COLORS.red;
  if (status === "delivered" || status === "completed") return COLORS.green;
  return COLORS.amber;
}

const TYPE_LABEL_KEY: Record<string, string> = {
  custom_procurement: "typeCustomProcurement",
  forgotten_essentials: "typeForgottenEssentials",
  parcel_transport: "typeParcelTransport",
  document_service: "typeDocumentService",
  queue_holding: "typeQueueHolding",
  service_dropoff: "typeServiceDropoff",
  multi_stop: "typeMultiStop",
  business_order: "typeBusinessOrder",
};

const TYPE_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  custom_procurement: "basket-outline",
  forgotten_essentials: "key-outline",
  parcel_transport: "cube-outline",
  document_service: "document-text-outline",
  queue_holding: "time-outline",
  service_dropoff: "sparkles-outline",
  multi_stop: "git-branch-outline",
  business_order: "storefront-outline",
};

// The same real photography used on New Errand's own option list — an
// errand only ever stores its type, not which specific option (of possibly
// several sharing that type) was picked, so this is one representative
// image per type rather than a 1:1 match to every option's own art.
// Types with no natural single photo (a freeform multi-stop task, or a
// business's own order, which isn't tied to any pillar's imagery) keep the
// plain icon badge instead.
const TYPE_IMAGES: Partial<Record<string, ImageSourcePropType>> = {
  custom_procurement: require("../../assets/market_place.jpg"),
  forgotten_essentials: require("../../assets/keyandid.jpg"),
  parcel_transport: require("../../assets/package.png"),
  document_service: require("../../assets/document.jpg"),
  queue_holding: require("../../assets/queue_line.jpg"),
  service_dropoff: require("../../assets/shoes.jpg"),
};

export default function OrdersScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const [errands, setErrands] = useState<ErrandSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const listAnim = useFadeIn(80);

  // Shows the last-known list instantly on mount instead of a blank spinner
  // — the focus effect below still polls right after, this just removes the
  // wait for whatever hasn't changed since last time.
  useEffect(() => {
    let cancelled = false;
    readCache<ErrandSummary[]>(ORDERS_CACHE_KEY).then((cached) => {
      if (cancelled || !cached) return;
      setErrands(cached);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      setError(null);
      // Includes a request that's still being matched (no envoy assigned
      // yet) — this used to be hidden here entirely and only visible on
      // Home's own takeover panel; now Orders is the one place to find
      // anything in flight, matched or not.
      const data = await listMyErrands();
      setErrands(data);
      writeCache(ORDERS_CACHE_KEY, data);
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("orders.loadErrorFallback")));
    } finally {
      setLoading(false);
    }
  }, []);

  // Polls while this screen is actually focused, alongside the on-focus
  // load above — an order's status (an envoy accepting, in particular) can
  // change while the user is just sitting on this list, and there's no
  // socket connection here to push that live the way the tracking screen's
  // own room-join does.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 10000);
      return () => clearInterval(timer);
    }, [load]),
  );

  async function confirmRemove() {
    if (!confirmRemoveId) return;
    // Close the modal immediately — it has no loading state of its own, so
    // leaving it open during the request meant it just sat there fully
    // interactive (Cancel/Remove still tappable) on top of the row's own
    // spinner until the request resolved, reading as two stuck loaders.
    const id = confirmRemoveId;
    setConfirmRemoveId(null);
    setRemovingId(id);
    setRemoveError(null);
    try {
      await removeErrand(id);
      setErrands((prev) => {
        const next = prev.filter((e) => e.id !== id);
        writeCache(ORDERS_CACHE_KEY, next);
        return next;
      });
    } catch (err) {
      // Leave the card in place, but say why instead of silently doing nothing.
      setRemoveError(friendlyErrorMessage(err instanceof Error ? err.message : t("orders.removeErrorFallback")));
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <View style={styles.container}>
      <TabHeader title={t("orders.title")} />

      {loading ? (
        <View style={styles.centered}>
          <Image source={require("../../assets/dai_mark_red.png")} style={styles.loadingMark} resizeMode="contain" />
          <LoadingDots />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : errands.length === 0 ? (
        <View style={styles.emptyFill}>
          <EmptyState
            icon="receipt-outline"
            title={t("orders.noOrdersYet")}
            subtitle={t("orders.noOrdersSubtitle")}
            ctaLabel={t("orders.makeARequest")}
            onPressCta={() => router.replace("/")}
          />
        </View>
      ) : (
        <Animated.View style={[{ flex: 1 }, listAnim]}>
          <FlatList
            data={errands}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
            ListHeaderComponent={
              removeError ? (
                <View style={styles.removeErrorBanner}>
                  <Ionicons name="alert-circle" size={16} color={COLORS.red} />
                  <Text style={styles.removeErrorText}>{removeError}</Text>
                </View>
              ) : null
            }
            renderItem={({ item }) => (
              <Pressable
                style={styles.card}
                onPress={() => router.push({ pathname: "/errand/[id]", params: { id: item.id } })}
              >
                {TYPE_IMAGES[item.type] ? (
                  <Image source={TYPE_IMAGES[item.type]} style={styles.cardThumb} />
                ) : (
                  <View style={styles.cardIconWrap}>
                    <Ionicons name={TYPE_ICONS[item.type] ?? "cube-outline"} size={20} color={COLORS.navy} />
                  </View>
                )}
                <View style={styles.cardTextCol}>
                  <Text style={[styles.cardTitle, { fontFamily: font("bold") }]}>
                    {TYPE_LABEL_KEY[item.type] ? t(`common.${TYPE_LABEL_KEY[item.type]}`) : item.type}
                  </Text>
                  <Text style={styles.cardMeta}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                </View>
                {removingId === item.id ? (
                  <View style={styles.removingRow}>
                    <LoadingDots size={9} />
                  </View>
                ) : (
                  <>
                    <View style={[styles.statusBadge, { backgroundColor: statusColor(item.status) }]}>
                      <Text style={[styles.statusBadgeText, { fontFamily: font("bold") }]}>
                        {STATUS_KEY[item.status] ? t(`orders.${STATUS_KEY[item.status]}`) : item.status}
                      </Text>
                    </View>
                    {item.status === "cancelled" ? (
                      <Pressable
                        style={styles.removeBtn}
                        hitSlop={8}
                        onPress={(e) => {
                          e.stopPropagation();
                          setRemoveError(null);
                          setConfirmRemoveId(item.id);
                        }}
                      >
                        <Ionicons name="trash-outline" size={17} color={COLORS.muted} />
                      </Pressable>
                    ) : (
                      <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
                    )}
                  </>
                )}
              </Pressable>
            )}
          />
        </Animated.View>
      )}

      <BottomNav active="orders" />

      <ConfirmModal
        visible={confirmRemoveId !== null}
        icon="trash-outline"
        title={t("orders.removeConfirmTitle")}
        message={t("orders.removeConfirmMessage")}
        confirmLabel={t("orders.removeConfirmLabel")}
        danger
        onConfirm={confirmRemove}
        onCancel={() => setConfirmRemoveId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  emptyFill: { flex: 1, alignItems: "center", justifyContent: "center" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 20 },
  loadingMark: { width: 111, height: 48 },
  error: { color: COLORS.red, fontSize: 13, textAlign: "center" },
  list: { padding: 20, gap: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    ...SHADOW.card,
  },
  cardIconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardThumb: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    flexShrink: 0,
  },
  cardTextCol: { flex: 1 },
  cardTitle: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.bold },
  cardMeta: { color: COLORS.muted, fontSize: 11, marginTop: 3, fontFamily: FONT.regular },
  statusBadge: {
    borderRadius: RADIUS.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
    flexShrink: 0,
  },
  statusBadgeText: { color: COLORS.white, fontSize: 10.5, fontFamily: FONT.bold },
  removeBtn: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  removingRow: { flex: 1, alignItems: "flex-end", justifyContent: "center" },
  removeErrorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(220,38,38,0.08)",
    borderRadius: RADIUS.md,
    padding: 12,
    marginBottom: 12,
  },
  removeErrorText: { flex: 1, color: COLORS.red, fontSize: 12.5, fontFamily: FONT.semibold },
});
