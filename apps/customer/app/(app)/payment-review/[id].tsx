import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { cancelErrand, getErrand, retryErrandPayment, verifyErrandPayment, type ErrandDetail } from "../../../lib/errands";
import { topUpWallet, verifyPendingTopUps } from "../../../lib/wallet";
import { API_URL } from "../../../lib/api";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { LoadingDots } from "../../../components/LoadingDots";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { useSession } from "../../../context/session";
import { friendlyErrorMessage } from "../../../lib/errorMessage";
import { useAppFont } from "../../../lib/useAppFont";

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

// Shown right after an errand/order is created and before Chapa's checkout
// opens — fee amounts are only known once the backend has actually
// calculated distance, so this can't come any earlier in the flow. Reached
// from new-errand.tsx and business/[id].tsx whenever there's a real
// checkoutUrl to pay (a sufficient wallet balance skips this entirely,
// since there's nothing left to review — it's already paid).
export default function PaymentReviewScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const { profile, refreshProfile } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [errand, setErrand] = useState<ErrandDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [toppingUp, setToppingUp] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      // Fresh balance every time this screen is seen — in particular right
      // after it's first reached from new-errand.tsx/business/[id].tsx,
      // since a wallet top-up could have settled moments earlier.
      refreshProfile().catch(() => {});
      getErrand(id)
        .then((data) => {
          if (!cancelled) setErrand(data);
        })
        .catch((err) => {
          if (!cancelled) setError(friendlyErrorMessage(err instanceof Error ? err.message : t("business.genericError")));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, t]),
  );

  const itemsCost = errand?.business
    ? errand.orderItems.reduce((sum, item) => sum + item.quantity * item.unitPriceEtb, 0)
    : 0;
  const total = errand ? itemsCost + errand.baseSourcingFeeEtb + errand.distanceFeeEtb + errand.serviceFeeEtb : 0;
  const walletBalance = profile?.walletBalanceEtb ?? 0;
  const walletCoversIt = walletBalance >= total;
  const shortfall = Math.max(1, Math.ceil(total - walletBalance));

  // Always re-checks the wallet balance server-side first, even though a
  // Chapa checkout may already exist — a top-up could have just landed,
  // and paying from wallet needs no checkout at all. Only opens Chapa (for
  // whatever the wallet still doesn't cover) if it isn't enough.
  async function payViaRetry() {
    if (!errand) return;
    const updated = await retryErrandPayment(errand.id);
    setErrand(updated);
    if (updated.escrow?.status === "held" || updated.escrow?.status === "released") {
      router.replace("/");
      return;
    }
    if (!updated.escrow?.checkoutUrl) return;
    await WebBrowser.openAuthSessionAsync(updated.escrow.checkoutUrl, `${API_URL}/payment-return?flow=order`);
    const verified = await verifyErrandPayment(errand.id);
    setErrand(verified);
    if (verified.escrow?.status === "held" || verified.escrow?.status === "released") {
      router.replace("/");
    }
    // Still pending (or Chapa hasn't confirmed yet) — stay on this screen so
    // the customer can see the real state and try again, rather than being
    // bounced to a Home screen that won't show anything new yet.
  }

  async function pay() {
    setPaying(true);
    setError(null);
    try {
      await payViaRetry();
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("business.genericError")));
    } finally {
      setPaying(false);
    }
  }

  // The "insufficient balance" primary action — tops up exactly the
  // shortfall (not an arbitrary preset amount), then immediately pays the
  // errand, which now resolves from the wallet with no second Chapa
  // checkout needed. Chosen over splitting one payment across wallet+Chapa
  // at once: this reuses two already-reliable, independently-tested flows
  // (top-up, pay-from-wallet) instead of a new combined-transaction path on
  // top of a payment gateway that's already proven unreliable in several
  // other ways this session.
  async function topUpAndPay() {
    if (!errand) return;
    setToppingUp(true);
    setError(null);
    try {
      const { checkoutUrl } = await topUpWallet(shortfall);
      if (!checkoutUrl) {
        setError(t("wallet.topUpErrorFallback"));
        return;
      }
      await WebBrowser.openAuthSessionAsync(checkoutUrl, `${API_URL}/payment-return?flow=topup`);
      await verifyPendingTopUps().catch(() => null);
      await refreshProfile().catch(() => {});
      await payViaRetry();
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("business.genericError")));
    } finally {
      setToppingUp(false);
    }
  }

  async function confirmAndCancel() {
    setConfirmCancel(false);
    setCancelling(true);
    setError(null);
    try {
      await cancelErrand(id);
      router.replace("/");
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("business.genericError")));
      setCancelling(false);
    }
  }

  if (loading || !errand) {
    return (
      <View style={styles.container}>
        <ScreenHeader title={t("paymentReview.title")} fallbackHref="/" />
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      </View>
    );
  }

  const alreadyPaid = errand.escrow?.status === "held" || errand.escrow?.status === "released";

  return (
    <View style={styles.container}>
      <ScreenHeader title={t("paymentReview.title")} fallbackHref="/" />
      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={[styles.typeLabel, { fontFamily: font("bold") }]}>
            {TYPE_LABEL_KEY[errand.type] ? t(`common.${TYPE_LABEL_KEY[errand.type]}`) : errand.type}
          </Text>
          <Text style={styles.subtitle}>{t("paymentReview.subtitle")}</Text>
        </View>

        <View style={styles.card}>
          {errand.business && (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{t("tracking.itemsSubtotal")}</Text>
              <Text style={styles.rowValue}>{itemsCost} ETB</Text>
            </View>
          )}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{errand.business ? t("tracking.deliveryFee") : t("tracking.baseFee")}</Text>
            <Text style={styles.rowValue}>{errand.baseSourcingFeeEtb} ETB</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{t("tracking.distanceFee")}</Text>
            <Text style={styles.rowValue}>{errand.distanceFeeEtb} ETB</Text>
          </View>
          {errand.serviceFeeEtb > 0 && (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{t("tracking.serviceFee")}</Text>
              <Text style={styles.rowValue}>{errand.serviceFeeEtb} ETB</Text>
            </View>
          )}
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={[styles.totalLabel, { fontFamily: font("extrabold") }]}>{t("paymentReview.total")}</Text>
            <Text style={[styles.totalValue, { fontFamily: font("extrabold") }]}>{total} ETB</Text>
          </View>
        </View>

        {alreadyPaid ? (
          <View style={styles.heldCard}>
            <Ionicons name="shield-checkmark" size={20} color={COLORS.green} />
            <Text style={[styles.heldTitle, { fontFamily: font("bold") }]}>
              {errand.escrow?.provider === "wallet" ? t("paymentReview.heldFromWallet") : t("paymentReview.heldPaid")}
            </Text>
            <Text style={styles.heldSubtitle}>{t("paymentReview.heldExplanation")}</Text>
          </View>
        ) : (
          <View style={styles.walletRow}>
            <Ionicons name="wallet-outline" size={15} color={COLORS.slate} />
            <Text style={styles.walletText}>
              {t("paymentReview.walletBalance", { amount: Math.round(walletBalance) })}
            </Text>
          </View>
        )}

        {error && <Text style={styles.errorText}>{error}</Text>}

        {alreadyPaid ? (
          <Pressable style={styles.payButton} onPress={() => router.replace("/")}>
            <Text style={[styles.payButtonText, { fontFamily: font("bold") }]}>{t("paymentReview.continue")}</Text>
          </Pressable>
        ) : walletCoversIt ? (
          <>
            <Pressable style={[styles.payButton, paying && styles.disabled]} onPress={pay} disabled={paying || cancelling}>
              {paying ? (
                <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
              ) : (
                <Text style={[styles.payButtonText, { fontFamily: font("bold") }]}>{t("paymentReview.payFromWallet")}</Text>
              )}
            </Pressable>
            <Pressable
              style={styles.cancelLink}
              onPress={() => setConfirmCancel(true)}
              disabled={paying || cancelling}
            >
              {cancelling ? (
                <LoadingDots size={6} />
              ) : (
                <Text style={styles.cancelLinkText}>{t("paymentReview.cancelRequest")}</Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              style={[styles.payButton, toppingUp && styles.disabled]}
              onPress={topUpAndPay}
              disabled={paying || toppingUp || cancelling}
            >
              {toppingUp ? (
                <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
              ) : (
                <Text style={[styles.payButtonText, { fontFamily: font("bold") }]}>
                  {t("paymentReview.topUpAndPay", { amount: shortfall })}
                </Text>
              )}
            </Pressable>
            <Pressable
              style={[styles.secondaryButton, paying && styles.disabled]}
              onPress={pay}
              disabled={paying || toppingUp || cancelling}
            >
              {paying ? (
                <LoadingDots colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
              ) : (
                <Text style={[styles.secondaryButtonText, { fontFamily: font("bold") }]}>
                  {t("paymentReview.payViaChapa", { amount: total })}
                </Text>
              )}
            </Pressable>
            <Pressable
              style={styles.cancelLink}
              onPress={() => setConfirmCancel(true)}
              disabled={paying || toppingUp || cancelling}
            >
              {cancelling ? (
                <LoadingDots size={6} />
              ) : (
                <Text style={styles.cancelLinkText}>{t("paymentReview.cancelRequest")}</Text>
              )}
            </Pressable>
          </>
        )}
      </View>

      <ConfirmModal
        visible={confirmCancel}
        icon="close-circle-outline"
        title={t("paymentReview.cancelConfirmTitle")}
        message={t("paymentReview.cancelConfirmMessage")}
        confirmLabel={t("paymentReview.cancelConfirmLabel")}
        danger
        onConfirm={confirmAndCancel}
        onCancel={() => setConfirmCancel(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  body: { padding: 20, gap: 14 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    ...SHADOW.card,
  },
  typeLabel: { color: COLORS.navy, fontSize: 16, marginBottom: 4 },
  subtitle: { color: COLORS.slate, fontSize: 12.5 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  rowLabel: { color: COLORS.slate, fontSize: 13 },
  rowValue: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.semibold },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 4, marginBottom: 12 },
  totalLabel: { color: COLORS.navy, fontSize: 14.5 },
  totalValue: { color: COLORS.amber, fontSize: 18 },
  walletRow: { flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" },
  heldCard: {
    backgroundColor: "rgba(22,163,74,0.08)",
    borderRadius: RADIUS.lg,
    padding: 16,
    alignItems: "center",
  },
  heldTitle: { color: COLORS.navy, fontSize: 14.5, marginTop: 8, marginBottom: 4, textAlign: "center" },
  heldSubtitle: { color: COLORS.slate, fontSize: 12.5, textAlign: "center", lineHeight: 18 },
  walletText: { color: COLORS.slate, fontSize: 12.5 },
  errorText: { color: "#DC2626", fontSize: 12.5, textAlign: "center" },
  payButton: {
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 15,
    alignItems: "center",
  },
  disabled: { opacity: 0.6 },
  payButtonText: { color: COLORS.white, fontSize: 15 },
  secondaryButton: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  secondaryButtonText: { color: COLORS.navy, fontSize: 14 },
  cancelLink: { alignItems: "center", paddingVertical: 8 },
  cancelLinkText: { color: COLORS.slate, fontSize: 13 },
});
