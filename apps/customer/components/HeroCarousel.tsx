import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
import { useEffect, useRef, useState } from "react";
import {
  ImageBackground,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
const AUTO_ADVANCE_MS = 4500;

export interface HeroSlide {
  headline: string;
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
            <Pressable key={i} onPress={slide.onPress}>
              <ImageBackground
                source={require("../assets/runner_holding_a_box.png")}
                style={[styles.slide, { width: cardWidth }]}
                imageStyle={styles.slideImage}
                resizeMode="cover"
              >
                <View style={styles.overlay} />
                <View style={styles.content}>
                  <Text style={styles.headline}>{slide.headline}</Text>
                </View>
              </ImageBackground>
            </Pressable>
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
  slideImage: {
    borderRadius: 20,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(24,24,24,0.45)",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    padding: 22,
    maxWidth: "62%",
  },
  headline: { color: COLORS.white, fontSize: 18, fontFamily: FONT.bold, lineHeight: 25 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 10, marginBottom: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#D8DCE1" },
  dotActive: { backgroundColor: COLORS.amber, width: 16 },
});
