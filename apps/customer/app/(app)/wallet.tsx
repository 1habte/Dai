import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BottomNav } from "../../components/BottomNav";

const COLORS = {
  navy: "#1A3755",
  amber: "#F9A11D",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
  green: "#16A34A",
  red: "#DC2626",
};

const QUICK_ACTIONS: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  bg: string;
  color: string;
}[] = [
  { icon: "phone-portrait-outline", label: "Top Up\nMobile", bg: "#FDF1E0", color: COLORS.navy },
  { icon: "flash-outline", label: "Pay\nBills", bg: "#FDF1E0", color: COLORS.amber },
  { icon: "storefront-outline", label: "Merchant\nPayment", bg: COLORS.amber, color: COLORS.white },
  { icon: "ellipsis-horizontal", label: "More\nOptions", bg: "#FDF1E0", color: COLORS.amber },
];

const TRANSACTIONS: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  label: string;
  time: string;
  amount: string;
  amountColor: string;
}[] = [
  {
    icon: "receipt-outline",
    iconBg: "#FDF1E0",
    iconColor: COLORS.amber,
    label: "Request Payment",
    time: "Today 10:24 AM",
    amount: "-ETB 120.00",
    amountColor: COLORS.red,
  },
  {
    icon: "add-circle-outline",
    iconBg: "#E6F7EA",
    iconColor: COLORS.green,
    label: "Wallet Top-up",
    time: "Yesterday 04:14 PM",
    amount: "+ETB 500.00",
    amountColor: COLORS.green,
  },
  {
    icon: "swap-horizontal-outline",
    iconBg: "#E8EEF7",
    iconColor: COLORS.navy,
    label: "Sent to Amanuel",
    time: "May 31, 2024 09:15 AM",
    amount: "-ETB 300.00",
    amountColor: COLORS.red,
  },
];

export default function WalletScreen() {
  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Text style={styles.title}>Wallet</Text>
          <View>
            <Ionicons name="notifications-outline" size={22} color={COLORS.navy} />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>3</Text>
            </View>
          </View>
        </View>

        <View style={styles.balanceCard}>
          <View style={styles.balanceTopRow}>
            <View>
              <Text style={styles.balanceLabel}>Runnr Balance</Text>
              <Text style={styles.balanceAmount}>ETB 1,250.00</Text>
            </View>
            <Ionicons name="wallet-outline" size={26} color={COLORS.white} />
          </View>

          <View style={styles.balanceDivider} />

          <View style={styles.balanceActions}>
            <View style={styles.balanceAction}>
              <View style={styles.balanceActionCircleOutline}>
                <Ionicons name="add" size={18} color={COLORS.white} />
              </View>
              <Text style={styles.balanceActionLabel}>Add Money</Text>
            </View>
            <View style={styles.balanceAction}>
              <View style={styles.balanceActionCircleFilled}>
                <Ionicons name="arrow-up" size={18} color={COLORS.white} />
              </View>
              <Text style={styles.balanceActionLabel}>Send Money</Text>
            </View>
            <View style={styles.balanceAction}>
              <View style={styles.balanceActionCircleOutline}>
                <Ionicons name="time-outline" size={18} color={COLORS.white} />
              </View>
              <Text style={styles.balanceActionLabel}>History</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActionsRow}>
          {QUICK_ACTIONS.map((a) => (
            <Pressable key={a.label} style={styles.quickActionCard}>
              <View style={[styles.quickActionIcon, { backgroundColor: a.bg }]}>
                <Ionicons name={a.icon} size={18} color={a.color} />
              </View>
              <Text style={styles.quickActionLabel}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          <Text style={styles.sectionLink}>See All</Text>
        </View>

        <View style={styles.transactionsCard}>
          {TRANSACTIONS.map((t, i) => (
            <Pressable
              key={t.label}
              style={[styles.transactionRow, i > 0 && styles.transactionRowBorder]}
            >
              <View style={[styles.transactionIcon, { backgroundColor: t.iconBg }]}>
                <Ionicons name={t.icon} size={18} color={t.iconColor} />
              </View>
              <View style={styles.transactionInfo}>
                <Text style={styles.transactionLabel}>{t.label}</Text>
                <Text style={styles.transactionTime}>{t.time}</Text>
              </View>
              <Text style={[styles.transactionAmount, { color: t.amountColor }]}>{t.amount}</Text>
              <Ionicons name="chevron-forward" size={16} color="#C6CBD2" />
            </Pressable>
          ))}
        </View>

        <View style={styles.inviteBanner}>
          <View style={styles.inviteIcon}>
            <Ionicons name="wallet" size={20} color={COLORS.navy} />
          </View>
          <View style={styles.inviteTextCol}>
            <Text style={styles.inviteTitle}>Invite Friends, Earn Rewards!</Text>
            <Text style={styles.inviteSubtitle}>Invite your friends and get bonus balance.</Text>
          </View>
          <Pressable style={styles.inviteButton}>
            <Text style={styles.inviteButtonText}>Invite Now</Text>
          </Pressable>
        </View>
      </ScrollView>

      <BottomNav active="wallet" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 12 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  title: { color: COLORS.navy, fontSize: 19, fontWeight: "800" },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.red,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  badgeText: { color: COLORS.white, fontSize: 8, fontWeight: "700" },
  balanceCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    padding: 20,
    marginBottom: 22,
  },
  balanceTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  balanceLabel: { color: "#B9C4D0", fontSize: 12, marginBottom: 4 },
  balanceAmount: { color: COLORS.white, fontSize: 24, fontWeight: "800" },
  balanceDivider: { height: 1, backgroundColor: "rgba(255,255,255,0.15)", marginBottom: 16 },
  balanceActions: { flexDirection: "row", justifyContent: "space-around" },
  balanceAction: { alignItems: "center", gap: 6 },
  balanceActionCircleOutline: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  balanceActionCircleFilled: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  balanceActionLabel: { color: COLORS.white, fontSize: 11, fontWeight: "600" },
  sectionTitle: { color: COLORS.navy, fontSize: 14, fontWeight: "700", marginBottom: 12 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionLink: { color: COLORS.amber, fontSize: 12, fontWeight: "600" },
  quickActionsRow: { flexDirection: "row", gap: 10, marginBottom: 22 },
  quickActionCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    gap: 8,
  },
  quickActionIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionLabel: {
    color: COLORS.navy,
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 13,
  },
  transactionsCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    marginBottom: 22,
  },
  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  transactionRowBorder: {
    borderTopWidth: 1,
    borderTopColor: "#F0F1F3",
  },
  transactionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  transactionInfo: { flex: 1 },
  transactionLabel: { color: COLORS.navy, fontSize: 13, fontWeight: "700" },
  transactionTime: { color: "#9AA6B2", fontSize: 11, marginTop: 2 },
  transactionAmount: { fontSize: 13, fontWeight: "700", marginRight: 4 },
  inviteBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FDF1E0",
    borderRadius: 16,
    padding: 16,
  },
  inviteIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FBE3BB",
    alignItems: "center",
    justifyContent: "center",
  },
  inviteTextCol: { flex: 1 },
  inviteTitle: { color: COLORS.navy, fontSize: 12, fontWeight: "700", marginBottom: 2 },
  inviteSubtitle: { color: "#8A6A2F", fontSize: 10.5, lineHeight: 14 },
  inviteButton: {
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  inviteButtonText: { color: COLORS.white, fontSize: 11, fontWeight: "700" },
});
