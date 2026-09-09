import { COLORS, RADIUS, SHADOW, FONT } from "../../../../lib/theme";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { SOCKET_EVENTS, type ErrandStatusUpdate } from "@runnr/types";
import { getErrand, type ErrandDetail } from "../../../../lib/errands";
import { getSocket } from "../../../../lib/socket";

const SPARKLE_POSITIONS = [
  { top: -6, left: -18 },
  { top: -14, right: -10 },
  { bottom: 2, left: -26 },
  { bottom: -12, right: -20 },
];

const POLL_MS = 3000;
// An envoy is considered "found" the moment the errand leaves the
// pre-assignment statuses — mirrors ACTIVE_STATUSES/pillar logic used
// elsewhere, kept narrow here since this screen only cares about that one
// transition.
const UNASSIGNED_STATUSES = ["requested", "escrow_held"];

function RadarPulse() {
  const rings = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loops = rings.map((ring, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 550),
          Animated.timing(ring, { toValue: 1, duration: 1650, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [rings]);

  return (
    <View style={styles.radarWrap}>
      {rings.map((ring, i) => (
        <Animated.View
          key={i}
          style={[
            styles.radarRing,
            {
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
            },
          ]}
        />
      ))}
      <View style={styles.circle}>
        <Ionicons name="bicycle" size={34} color={COLORS.white} />
      </View>
    </View>
  );
}

export default function ErrandConfirmedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [errand, setErrand] = useState<ErrandDetail | null>(null);
  const found = !!errand && !UNASSIGNED_STATUSES.includes(errand.status);
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    const socket = getSocket();
    socket.emit("errand:join", id);

    async function poll() {
      try {
        const detail = await getErrand(id);
        if (!cancelled) setErrand(detail);
      } catch {
        // Try again next tick or on the next socket push.
      }
    }
    poll();
    const timer = setInterval(poll, POLL_MS);

    function onStatus(update: ErrandStatusUpdate) {
      if (update.errandId === id) poll();
    }
    socket.on(SOCKET_EVENTS.ERRAND_STATUS, onStatus);

    return () => {
      cancelled = true;
      clearInterval(timer);
      socket.off(SOCKET_EVENTS.ERRAND_STATUS, onStatus);
    };
  }, [id]);

  useEffect(() => {
    if (!found) return;
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 350, useNativeDriver: true }),
    ]).start();
  }, [found, scale, opacity]);

  const envoyName = errand?.runner?.user.fullName?.split(" ")[0] ?? "your envoy";

  return (
    <View style={styles.container}>
      {found ? (
        <>
          <Animated.View style={[styles.iconWrap, { transform: [{ scale }], opacity }]}>
            {SPARKLE_POSITIONS.map((pos, i) => (
              <Ionicons key={i} name="sparkles" size={14} color={COLORS.amber} style={[styles.sparkle, pos]} />
            ))}
            <View style={styles.circle}>
              <Ionicons name="checkmark" size={40} color={COLORS.white} />
            </View>
          </Animated.View>

          <Text style={styles.title}>Envoy Found!</Text>
          <Text style={styles.subtitle}>{envoyName} is on it.</Text>

          <View style={styles.messageBox}>
            <Ionicons name="bicycle-outline" size={22} color={COLORS.navy} />
            <Text style={styles.messageText}>
              {envoyName} has accepted your request and is heading out now.
            </Text>
          </View>
        </>
      ) : (
        <>
          <RadarPulse />
          <Text style={styles.title}>Finding You an Envoy</Text>
          <Text style={styles.subtitle}>Matching you with a nearby envoy…</Text>

          <View style={styles.messageBox}>
            <Ionicons name="time-outline" size={22} color={COLORS.navy} />
            <Text style={styles.messageText}>This usually takes less than a minute. We'll let you know the moment someone accepts.</Text>
          </View>
        </>
      )}

      <Pressable
        style={styles.button}
        onPress={() => router.replace({ pathname: "/errand/[id]", params: { id } })}
      >
        <Ionicons name="location-outline" size={18} color={COLORS.white} />
        <Text style={styles.buttonText}>Track Order</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 32 },
  iconWrap: { marginBottom: 24 },
  sparkle: { position: "absolute" },
  radarWrap: { width: 96, height: 96, alignItems: "center", justifyContent: "center", marginBottom: 24 },
  radarRing: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: COLORS.amber,
  },
  circle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOW.card,
  },
  title: { color: COLORS.navy, fontSize: 24, fontFamily: FONT.extrabold, marginBottom: 6 },
  subtitle: { color: COLORS.slate, fontSize: 15, marginBottom: 28 },
  messageBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 18,
    marginBottom: 32,
    width: "100%",
  },
  messageText: { flex: 1, color: COLORS.navy, fontSize: 13, lineHeight: 19 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.amber,
    borderRadius: 999,
    paddingVertical: 16,
    width: "100%",
  },
  buttonText: { color: COLORS.white, fontSize: 15, fontFamily: FONT.bold },
});
