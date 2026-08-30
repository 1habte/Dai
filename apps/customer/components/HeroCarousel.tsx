import { useEffect, useRef, useState } from "react";
import {
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const COLORS = { navy: "#031B35", amber: "#FE5601", white: "#FFFFFF" };
const AUTO_ADVANCE_MS = 4500;

export interface HeroSlide {
  icon: keyof typeof Ionicons.glyphMap;
  headline: string;
  ctaLabel: string;
  onPress: () => void;
}

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [cardWidth, setCardWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!cardWidth) return;
    const timer = setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % slides.length;
        scrollRef.current?.scrollTo({ x: next * cardWidth, animated: true });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [cardWidth, slides.length]);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!cardWidth) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / cardWidth);
    if (next !== index) setIndex(next);
  }

  return (
    <View onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}>
      {cardWidth > 0 && (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          scrollEventThrottle={16}
        >
          {slides.map((slide, i) => (
            <View key={i} style={[styles.slide, { width: cardWidth }]}>
              <Image
                source={require("../assets/runner_holding_a_box.png")}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              <View style={styles.content}>
                <View style={styles.iconBadge}>
                  <Ionicons name={slide.icon} size={20} color={COLORS.amber} />
                </View>
                <Text style={styles.headline}>{slide.headline}</Text>
                <Pressable style={styles.button} onPress={slide.onPress}>
                  <Text style={styles.buttonText}>{slide.ctaLabel}</Text>
                  <Ionicons name="arrow-forward" size={14} color={COLORS.navy} />
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <View style={styles.dots}>
        {slides.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: {
    backgroundColor: COLORS.navy,
    borderRadius: 20,
    overflow: "hidden",
    height: 170,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    padding: 22,
    maxWidth: "62%",
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  headline: { color: COLORS.white, fontSize: 18, fontWeight: "700", lineHeight: 25, marginBottom: 16 },
  button: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  buttonText: { color: COLORS.navy, fontSize: 12, fontWeight: "700" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 10, marginBottom: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#D8DCE1" },
  dotActive: { backgroundColor: COLORS.amber, width: 16 },
});
