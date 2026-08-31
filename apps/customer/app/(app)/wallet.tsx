import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav } from "../../components/BottomNav";
import { ConfirmModal } from "../../components/ConfirmModal";
import { useSession } from "../../context/session";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

export default function WalletScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useSession();
  const [showTopUp, setShowTopUp] = useState(false);

  return (
    <View style={styles.container}>
      <View style={[styles.scroll, { paddingTop: 20 + insets.top }]}>
        <Text style={styles.title}>Wallet</Text>

        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>RUNNR Balance</Text>
          <Text style={styles.balanceAmount}>
            ETB {(profile?.walletBalanceEtb ?? 0).toLocaleString()}
          </Text>
          <Pressable style={styles.topUpButton} onPress={() => setShowTopUp(true)}>
            <Ionicons name="add" size={16} color={COLORS.navy} />
            <Text style={styles.topUpText}>Top Up</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Transaction History</Text>
        <View style={styles.emptyCard}>
          <Ionicons name="receipt-outline" size={28} color="#C7CDD3" />
          <Text style={styles.emptyText}>No transactions yet.</Text>
        </View>
      </View>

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
  scroll: { paddingHorizontal: 20, paddingBottom: 20, flex: 1 },
  title: { color: COLORS.navy, fontSize: 19, fontWeight: "800", marginBottom: 18 },
  balanceCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
  },
  balanceLabel: { color: "#B9C4D0", fontSize: 12, marginBottom: 6 },
  balanceAmount: { color: COLORS.white, fontSize: 26, fontWeight: "800", marginBottom: 16 },
  topUpButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 18,
  },
  topUpText: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  sectionTitle: { color: COLORS.navy, fontSize: 14, fontWeight: "700", marginBottom: 12 },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 32,
    alignItems: "center",
    gap: 8,
  },
  emptyText: { color: COLORS.slate, fontSize: 13 },
});
