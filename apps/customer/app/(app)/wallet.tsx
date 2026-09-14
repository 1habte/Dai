import { COLORS, RADIUS, FONT } from "../../lib/theme";
import { useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { ScreenHeader } from "../../components/ScreenHeader";
import { EmptyState } from "../../components/EmptyState";
import { ConfirmModal } from "../../components/ConfirmModal";
import { useFadeIn } from "../../hooks/useFadeIn";
import { useSession } from "../../context/session";
import { useAppFont } from "../../lib/useAppFont";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function WalletScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { profile } = useSession();
  const [showTopUp, setShowTopUp] = useState(false);
  const bodyAnim = useFadeIn(80);

  return (
    <View style={styles.container}>
      <ScreenHeader title={t("wallet.title")} fallbackHref="/profile" />

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scroll, { paddingBottom: 20 + insets.bottom }]}
      >
        <Animated.View style={bodyAnim}>
          <LinearGradient
            colors={[COLORS.navy, COLORS.navyLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.balanceCard}
          >
            <Ionicons name="wallet" size={96} color="rgba(255,255,255,0.06)" style={styles.balanceIcon} />
            <Text style={[styles.balanceLabel, { fontFamily: font("semibold") }]}>{t("wallet.balanceLabel")}</Text>
            <Text style={styles.balanceAmount}>
              ETB {(profile?.walletBalanceEtb ?? 0).toLocaleString()}
            </Text>
            <Pressable style={styles.topUpButton} onPress={() => setShowTopUp(true)}>
              <Ionicons name="add" size={16} color={COLORS.navy} />
              <Text style={[styles.topUpText, { fontFamily: font("bold") }]}>{t("wallet.topUp")}</Text>
            </Pressable>
          </LinearGradient>

          <Text style={[styles.sectionTitle, { fontFamily: font("bold") }]}>{t("wallet.recentActivity")}</Text>
          <View style={styles.emptyCard}>
            <EmptyState
              icon="receipt-outline"
              title={t("wallet.noActivityYet")}
              subtitle={t("wallet.noActivitySubtitle")}
            />
          </View>
        </Animated.View>
      </ScrollView>

      <ConfirmModal
        visible={showTopUp}
        icon="wallet-outline"
        title={t("wallet.topUpTitle")}
        message={t("wallet.topUpComingSoon")}
        confirmLabel={t("wallet.gotIt")}
        cancelLabel={null}
        onConfirm={() => setShowTopUp(false)}
        onCancel={() => setShowTopUp(false)}
      />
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
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
