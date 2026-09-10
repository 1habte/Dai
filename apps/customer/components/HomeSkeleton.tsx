import { COLORS } from "../lib/theme";
import { useEffect, useRef } from "react";
import { Animated, Easing, ScrollView, StyleSheet, View } from "react-native";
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

// Mirrors Home's real layout (location bar, search bar, hero carousel,
// pillar list) with shimmering placeholders in the same proportions — shown
// the instant Home mounts instead of a blank screen with a spinner, so
// there's something recognizable on screen right away. Deliberately leaves
// out a "shops near you" placeholder: that section only renders on the real
// page when there actually are nearby businesses, so guessing it here would
// often show a shape the real page never does.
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

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Bone width="100%" height={170} radius={20} shimmer={shimmer} style={styles.heroBone} />

        <Bone width={190} height={14} shimmer={shimmer} style={styles.sectionTitleBone} />
        <View style={styles.pillarList}>
          {[0, 1, 2].map((i) => (
            <Bone key={i} width="100%" height={136} radius={22} shimmer={shimmer} />
          ))}
        </View>
      </ScrollView>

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
  scrollArea: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 12 },
  heroBone: { marginBottom: 24 },
  sectionTitleBone: { marginBottom: 12 },
  pillarList: { gap: 14 },
});
