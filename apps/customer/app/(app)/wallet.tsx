import { COLORS, RADIUS, FONT } from "../../lib/theme";
import { useCallback, useEffect, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScreenHeader } from "../../components/ScreenHeader";
import { EmptyState } from "../../components/EmptyState";
import { LoadingDots } from "../../components/LoadingDots";
import { useFadeIn } from "../../hooks/useFadeIn";
import { useSession } from "../../context/session";
import { useAppFont } from "../../lib/useAppFont";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getWalletActivity, topUpWallet, verifyPendingTopUps, type WalletActivityRecord } from "../../lib/wallet";
import { readCache, writeCache } from "../../lib/cache";
import { API_URL } from "../../lib/api";
import { friendlyErrorMessage } from "../../lib/errorMessage";

const PRESET_AMOUNTS = [100, 200, 500, 1000];
const ACTIVITY_CACHE_KEY = "wallet_activity";

// Purely informational here — Chapa's own hosted checkout page is still
// where the customer actually picks a method and completes the charge, this
// is just showing what's available before they get there. Generic icons,
// not the real Telebirr/CBE Birr/Amole marks (no asset source for those).
const PAYMENT_METHODS: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "telebirr", label: "Telebirr", icon: "phone-portrait-outline" },
  { key: "cbebirr", label: "CBE Birr", icon: "card-outline" },
  { key: "amole", label: "Amole", icon: "wallet-outline" },
];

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

export default function WalletScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useSession();
  const { justToppedUp } = useLocalSearchParams<{ justToppedUp?: string }>();
  const [showTopUp, setShowTopUp] = useState(false);
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activity, setActivity] = useState<WalletActivityRecord[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [topUpBanner, setTopUpBanner] = useState<"success" | "pending" | null>(null);
  const bodyAnim = useFadeIn(80);

  // Shows the last-known activity instantly on mount instead of a blank
  // spinner — the focus effect below still refreshes right after.
  useEffect(() => {
    let cancelled = false;
    readCache<WalletActivityRecord[]>(ACTIVITY_CACHE_KEY).then((cached) => {
      if (cancelled || !cached) return;
      setActivity(cached);
      setLoadingActivity(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Shared by the focus effect, pull-to-refresh, and submitTopUp's own
  // post-checkout verify — one place that re-checks with Chapa, reloads the
  // balance + activity, and (when asked) decides what the top-up banner
  // should say based on what actually came back.
  async function refreshWallet(showBanner: boolean) {
    const verified = await verifyPendingTopUps().catch(() => null);
    await refreshProfile().catch(() => {});
    const data = verified ?? (await getWalletActivity().catch(() => null));
    if (data) {
      setActivity(data);
      writeCache(ACTIVITY_CACHE_KEY, data);
      if (showBanner) {
        const latestTopUp = data.find((a) => a.kind === "topup");
        setTopUpBanner(latestTopUp?.status === "held" ? "success" : "pending");
      }
    }
    setLoadingActivity(false);
  }

  // Refreshes every time the screen regains focus — in particular, coming
  // back from the Chapa checkout browser after a top-up, so the new balance
  // and activity row show up without needing a manual pull-to-refresh.
  // justToppedUp (set by payment-return.tsx's fallback redirect, for when
  // openAuthSessionAsync didn't intercept the checkout itself) also surfaces
  // the result as a banner instead of silently updating numbers with no
  // feedback at all.
  useFocusEffect(
    useCallback(() => {
      refreshWallet(justToppedUp === "1");
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [justToppedUp]),
  );

  async function onPullToRefresh() {
    setRefreshing(true);
    await refreshWallet(false);
    setRefreshing(false);
  }

  function openTopUp() {
    setAmount("");
    setPhone(profile?.phone ?? "");
    setError(null);
    setShowTopUp(true);
  }

  async function submitTopUp() {
    const value = Number(amount);
    if (!value || value <= 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const { checkoutUrl } = await topUpWallet(value, phone.trim() || undefined);
      if (!checkoutUrl) {
        setError(t("wallet.topUpErrorFallback"));
        return;
      }
      setShowTopUp(false);
      // In-app checkout tab instead of the external browser — see
      // new-errand.tsx's submit() for the full reasoning. The focus effect
      // above re-verifies as soon as this screen regains focus either way,
      // but this still re-checks + shows the banner itself immediately,
      // since staying on this exact screen is the common case (the focus
      // effect only re-fires if focus was actually lost).
      await WebBrowser.openAuthSessionAsync(checkoutUrl, `${API_URL}/payment-return?flow=topup`);
      await refreshWallet(true);
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("wallet.topUpErrorFallback")));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={t("wallet.title")} fallbackHref="/profile" />

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scroll, { paddingBottom: 20 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullToRefresh} />}
      >
        <Animated.View style={bodyAnim}>
          {topUpBanner && (
            <Pressable
              style={[styles.topUpBanner, topUpBanner === "pending" && styles.topUpBannerPending]}
              onPress={() => setTopUpBanner(null)}
            >
              <Ionicons
                name={topUpBanner === "success" ? "checkmark-circle" : "time"}
                size={18}
                color={topUpBanner === "success" ? COLORS.green : COLORS.amber}
              />
              <Text style={styles.topUpBannerText}>
                {topUpBanner === "success" ? t("wallet.topUpSuccessBanner") : t("wallet.topUpPendingBanner")}
              </Text>
              <Ionicons name="close" size={16} color={COLORS.muted} />
            </Pressable>
          )}

          <LinearGradient
            colors={[COLORS.navy, COLORS.navyLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.balanceCard}
          >
            <Ionicons name="wallet" size={96} color="rgba(255,255,255,0.06)" style={styles.balanceIcon} />
            <Text style={[styles.balanceLabel, { fontFamily: font("semibold") }]}>{t("wallet.balanceLabel")}</Text>
            <Text style={styles.balanceAmount}>
              ETB {Math.round(profile?.walletBalanceEtb ?? 0).toLocaleString()}
            </Text>
            <Pressable style={styles.topUpButton} onPress={openTopUp}>
              <Ionicons name="add" size={16} color={COLORS.navy} />
              <Text style={[styles.topUpText, { fontFamily: font("bold") }]}>{t("wallet.topUp")}</Text>
            </Pressable>
          </LinearGradient>

          <Text style={[styles.sectionTitle, { fontFamily: font("bold") }]}>{t("wallet.recentActivity")}</Text>
          {loadingActivity ? (
            <View style={styles.loadingWrap}>
              <LoadingDots />
            </View>
          ) : activity.length === 0 ? (
            <View style={styles.emptyCard}>
              <EmptyState
                icon="receipt-outline"
                title={t("wallet.noActivityYet")}
                subtitle={t("wallet.noActivitySubtitle")}
              />
            </View>
          ) : (
            <View style={styles.activityList}>
              {activity.map((item) => {
                const isTopUp = item.kind === "topup";
                const isPending = item.status === "pending";
                const label = isTopUp
                  ? isPending
                    ? t("wallet.topUpPending")
                    : t("wallet.topUpReceived")
                  : TYPE_LABEL_KEY[item.errandType]
                    ? t(`common.${TYPE_LABEL_KEY[item.errandType]}`)
                    : item.errandType;
                return (
                  <View key={item.id} style={styles.activityRow}>
                    <View style={styles.activityIconWrap}>
                      <Ionicons
                        name={isPending ? "time-outline" : isTopUp ? "arrow-down-circle" : "bag-outline"}
                        size={18}
                        color={isPending ? COLORS.slate : isTopUp ? COLORS.green : COLORS.navy}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.activityLabel, { fontFamily: font("semibold") }]}>{label}</Text>
                      <Text style={styles.activityDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                    </View>
                    <Text
                      style={[
                        styles.activityAmount,
                        { fontFamily: font("extrabold") },
                        !isTopUp && styles.activityAmountDebit,
                      ]}
                    >
                      {isTopUp ? "+" : "-"}
                      {Math.round(Number(item.amountEtb)).toLocaleString()} ETB
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </Animated.View>
      </ScrollView>

      <Modal visible={showTopUp} transparent animationType="fade" onRequestClose={() => setShowTopUp(false)}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
        <Pressable style={styles.modalBackdropPress} onPress={() => setShowTopUp(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { fontFamily: font("extrabold") }]}>{t("wallet.topUpTitle")}</Text>
            <Text style={styles.modalSubtitle}>{t("wallet.topUpSubtitle")}</Text>

            <View style={styles.presetRow}>
              {PRESET_AMOUNTS.map((preset) => {
                const active = amount === String(preset);
                return (
                  <Pressable
                    key={preset}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => setAmount(String(preset))}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        { fontFamily: font(active ? "bold" : "semibold") },
                        active && styles.presetChipTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.amountInputRow}>
              <TextInput
                style={[styles.amountInput, { fontFamily: font("bold") }]}
                value={amount}
                onChangeText={setAmount}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor="#9AA6B2"
                autoFocus
              />
              <Text style={[styles.amountSuffix, { fontFamily: font("bold") }]}>ETB</Text>
            </View>

            <Text style={[styles.fieldLabel, { fontFamily: font("semibold") }]}>{t("wallet.payWithLabel")}</Text>
            <View style={styles.paymentMethodRow}>
              {PAYMENT_METHODS.map((m) => (
                <View key={m.key} style={styles.paymentMethodChip}>
                  <Ionicons name={m.icon} size={14} color={COLORS.navy} />
                  <Text style={[styles.paymentMethodText, { fontFamily: font("semibold") }]}>{m.label}</Text>
                </View>
              ))}
            </View>

            <Text style={[styles.fieldLabel, { fontFamily: font("semibold") }]}>{t("wallet.payPhoneLabel")}</Text>
            <TextInput
              style={[styles.phoneInput, { fontFamily: font("semibold") }]}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder={t("wallet.payPhonePlaceholder")}
              placeholderTextColor="#9AA6B2"
            />
            <Text style={styles.phoneHint}>{t("wallet.payPhoneHint")}</Text>

            {error && <Text style={styles.modalError}>{error}</Text>}

            <View style={styles.modalButtonRow}>
              <Pressable style={styles.modalCancelButton} onPress={() => setShowTopUp(false)} disabled={submitting}>
                <Text style={[styles.modalCancelText, { fontFamily: font("bold") }]}>{t("common.cancel")}</Text>
              </Pressable>
              <Pressable
                style={[styles.modalConfirmButton, (!Number(amount) || submitting) && styles.modalButtonDisabled]}
                onPress={submitTopUp}
                disabled={!Number(amount) || submitting}
              >
                {submitting ? (
                  <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
                ) : (
                  <Text style={[styles.modalConfirmText, { fontFamily: font("bold") }]}>{t("wallet.topUp")}</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scrollArea: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 20 },
  balanceCard: {
    borderRadius: RADIUS.lg + 2,
    padding: 22,
    marginBottom: 24,
    overflow: "hidden",
  },
  balanceIcon: { position: "absolute", right: -12, bottom: -16, transform: [{ rotate: "-12deg" }] },
  balanceLabel: { color: "rgba(255,255,255,0.65)", fontSize: 12, marginBottom: 6, fontFamily: FONT.semibold },
  balanceAmount: { color: COLORS.white, fontSize: 30, fontFamily: FONT.extrabold, marginBottom: 18 },
  topUpButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.pill,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  topUpText: { color: COLORS.navy, fontSize: 13, fontFamily: FONT.bold },
  sectionTitle: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.bold, marginBottom: 12 },
  loadingWrap: { paddingVertical: 24, alignItems: "center" },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activityList: { gap: 10 },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  activityIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  activityLabel: { color: COLORS.navy, fontSize: 13.5 },
  activityDate: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  activityAmount: { color: COLORS.green, fontSize: 14 },
  activityAmountDebit: { color: COLORS.navy },
  topUpBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(22,163,74,0.1)",
    borderRadius: RADIUS.md,
    padding: 12,
    marginBottom: 16,
  },
  topUpBannerPending: { backgroundColor: COLORS.amberSoft },
  topUpBannerText: { flex: 1, color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.semibold },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24,24,24,0.55)",
    padding: 28,
  },
  modalBackdropPress: { flex: 1, alignItems: "center", justifyContent: "center" },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 22,
  },
  modalTitle: { color: COLORS.navy, fontSize: 17, marginBottom: 4, textAlign: "center" },
  modalSubtitle: { color: COLORS.slate, fontSize: 12.5, textAlign: "center", marginBottom: 18 },
  presetRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  presetChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  presetChipActive: { backgroundColor: COLORS.amber, borderColor: COLORS.amber },
  presetChipText: { color: COLORS.navy, fontSize: 13 },
  presetChipTextActive: { color: COLORS.white },
  amountInputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.border,
    paddingBottom: 12,
    marginBottom: 16,
  },
  amountInput: { fontSize: 32, color: COLORS.navy, textAlign: "right", minWidth: 80 },
  amountSuffix: { fontSize: 16, color: COLORS.slate },
  fieldLabel: { color: COLORS.slate, fontSize: 12, marginBottom: 8 },
  paymentMethodRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  paymentMethodChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  paymentMethodText: { color: COLORS.navy, fontSize: 11.5 },
  phoneInput: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    color: COLORS.navy,
    fontSize: 14,
  },
  phoneHint: { color: COLORS.muted, fontSize: 11, marginTop: 6, marginBottom: 16 },
  modalError: { color: COLORS.red, fontSize: 12.5, textAlign: "center", marginBottom: 12 },
  modalButtonRow: { flexDirection: "row", gap: 10 },
  modalCancelButton: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  modalCancelText: { color: COLORS.slate, fontSize: 14 },
  modalConfirmButton: {
    flex: 1,
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  modalButtonDisabled: { opacity: 0.5 },
  modalConfirmText: { color: COLORS.white, fontSize: 14 },
});
