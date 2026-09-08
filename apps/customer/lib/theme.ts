// Single source of truth for color/radius/shadow/type tokens — every screen
// used to redeclare its own local `const COLORS = {...}` with a different
// subset of the palette, which is how drift starts even when the values
// happen to agree today.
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
  // A deliberately heavier tier for the few "hero" elements that should
  // feel more lifted than an ordinary card — e.g. Home's pillar cards.
  heavy: {
    shadowColor: "#0B1B2B",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 3,
  },
};

// React Native fakes fontWeight on the system font by picking a nearby
// installed style, but a real variable-weight family needs the actual
// PostScript name per weight — these are the names @expo-google-fonts
// registers via useFonts() in app/_layout.tsx.
export const FONT = {
  regular: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
};
