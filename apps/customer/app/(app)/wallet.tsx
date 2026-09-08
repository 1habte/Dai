import { COLORS, RADIUS, FONT } from "../../lib/theme";
import { useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { BottomNav } from "../../components/BottomNav";
import { TabHeader } from "../../components/TabHeader";
import { EmptyState } from "../../components/EmptyState";
import { ConfirmModal } from "../../components/ConfirmModal";
import { useFadeIn } from "../../hooks/useFadeIn";
import { useSession } from "../../context/session";

export default function WalletScreen() {
  const { profile } = useSession();
  const [showTopUp, setShowTopUp] = useState(false);
  const bodyAnim = useFadeIn(80);

  return (
    <View style={styles.container}>
      <TabHeader title="Wallet" />

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scroll}>
        <Animated.View style={bodyAnim}>
          <LinearGradient
            colors={[COLORS.navy, COLORS.navyLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.balanceCard}
          >
            <Ionicons name="wallet" size={96} color="rgba(255,255,255,0.06)" style={styles.balanceIcon} />
            <Text style={styles.balanceLabel}>RUNNR Balance</Text>
            <Text style={styles.balanceAmount}>
              ETB {(profile?.walletBalanceEtb ?? 0).toLocaleString()}
            </Text>
            <Pressable style={styles.topUpButton} onPress={() => setShowTopUp(true)}>
              <Ionicons name="add" size={16} color={COLORS.navy} />
              <Text style={styles.topUpText}>Top Up</Text>
            </Pressable>
          </LinearGradient>

          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <View style={styles.emptyCard}>
            <EmptyState
              icon="receipt-outline"
              title="No activity yet"
              subtitle="Top-ups and errand payments will show up here."
            />
          </View>
        </Animated.View>
      </ScrollView>

      <BottomNav active="wallet" />

      <ConfirmModal
        visible={showTopUp}
        icon="wallet-outline"
        title="Top Up"
        message="Wallet top-up is coming soon."
        confirmLabel="Got it"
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
