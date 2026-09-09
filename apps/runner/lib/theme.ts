// Same tokens as apps/customer/lib/theme.ts — one brand, kept in sync by
// hand across the two apps since they aren't set up to share a package yet.
export const COLORS = {
  navy: "#031B35",
  navyLight: "#0E2C4D",
  navySoft: "rgba(3,27,53,0.18)",
  amber: "#FE5601",
  amberSoft: "rgba(254,86,1,0.1)",
  amberBorder: "rgba(254,86,1,0.3)",
  slate: "#6D7278",
  muted: "#9AA6B2",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
  green: "#16A34A",
  red: "#DC2626",
  cream: "#FDF8F0",
};

export const RADIUS = { sm: 12, md: 14, lg: 18, pill: 999 };

export const SHADOW = {
  card: {
    shadowColor: "#0B1B2B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  heavy: {
    shadowColor: "#0B1B2B",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
};

export const FONT = {
  regular: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
};
