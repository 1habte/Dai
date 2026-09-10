import { COLORS } from "../lib/theme";
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav } from "./BottomNav";

const SHIMMER_WIDTH = 120;
const SHIMMER_RANGE = 420; // wide enough to sweep clear across the screen

function useShimmer() {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(value, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return value;
}

// One shared clock (passed down, not re-created per block) so every
// skeleton shape on the screen shimmers in sync instead of each running its
// own out-of-phase loop.
function Bone({ width, height, radius = 10, shimmer, style }: {
  width: number | `${number}%`;
  height: number;
  radius?: number;
  shimmer: Animated.Value;
  style?: object;
}) {
  const translateX = shimmer.interpolate({ inputRange: [0, 1], outputRange: [-SHIMMER_WIDTH, SHIMMER_RANGE] });
  return (
    <View style={[{ width, height, borderRadius: radius, backgroundColor: "#E7E9EC", overflow: "hidden" }, style]}>
      <Animated.View style={[styles.shimmerStrip, { transform: [{ translateX }] }]}>
        <LinearGradient
          colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.75)", "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

// Mirrors Home's real layout (location bar, search bar, hero carousel, shop
// rail, pillar list) with shimmering placeholders in the same proportions —
// shown the instant Home mounts instead of a blank screen with a spinner, so
// there's something recognizable on screen right away.
export function HomeSkeleton() {
  const insets = useSafeAreaInsets();
  const shimmer = useShimmer();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: 20 + insets.top }]}>
        <View style={styles.locationBar}>
          <Bone width={18} height={18} radius={9} shimmer={shimmer} />
          <View style={styles.locationTextCol}>
            <Bone width={70} height={8} shimmer={shimmer} style={styles.locationLabelBone} />
            <Bone width={150} height={12} shimmer={shimmer} />
          </View>
        </View>
        <Bone width="100%" height={44} radius={999} shimmer={shimmer} style={styles.searchBarBone} />
      </View>

      <View style={styles.scroll}>
        <Bone width="100%" height={170} radius={20} shimmer={shimmer} style={styles.heroBone} />

        <Bone width={130} height={14} shimmer={shimmer} style={styles.sectionTitleBone} />
        <View style={styles.shopRail}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={styles.shopCard}>
              <Bone width={56} height={56} radius={16} shimmer={shimmer} />
              <Bone width={44} height={8} shimmer={shimmer} />
            </View>
          ))}
        </View>

        <Bone width={190} height={14} shimmer={shimmer} style={styles.sectionTitleBone} />
        <View style={styles.pillarList}>
          {[0, 1, 2].map((i) => (
            <Bone key={i} width="100%" height={136} radius={22} shimmer={shimmer} />
          ))}
        </View>
      </View>

      <BottomNav active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  shimmerStrip: { position: "absolute", top: 0, bottom: 0, width: SHIMMER_WIDTH },
  header: { paddingHorizontal: 20, backgroundColor: COLORS.bg },
  locationBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  locationTextCol: { flex: 1, gap: 6 },
  locationLabelBone: { marginBottom: 2 },
  searchBarBone: { marginBottom: 20 },
  scroll: { flex: 1, paddingHorizontal: 20 },
  heroBone: { marginBottom: 24 },
  sectionTitleBone: { marginBottom: 12 },
  shopRail: { flexDirection: "row", gap: 14, marginBottom: 16 },
  shopCard: { width: 56, alignItems: "center", gap: 6 },
  pillarList: { gap: 14 },
});
