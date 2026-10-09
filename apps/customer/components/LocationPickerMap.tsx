import { COLORS } from "../lib/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Mapbox, { Camera, LineLayer, MapView, MarkerView, ShapeSource } from "@rnmapbox/maps";
import type { StopKind } from "../lib/errands";

// Used whenever no stop has coordinates yet — keeps the map from opening on
// (0, 0) in the ocean.
const ADDIS_ABABA_CENTER: [number, number] = [38.7635, 9.005];

// A rough degrees-distance, not true haversine — plenty accurate just to
// decide "is this a normal incremental move or an implausible teleport"
// (a stale/bad fix, or the runner having been offline a while).
function roughDegreeDistance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  return Math.hypot(a.lat - b.lat, a.lng - b.lng);
}

// The runner's position updates every few seconds (see runnerProfile.tsx's
// watchPositionAsync), and MarkerView just re-renders at each new coordinate
// — teleporting the dot instead of gliding, the way a real moving vehicle
// would. This glides it from the last position to each new one over roughly
// the same span as the update interval, so motion reads as continuous
// instead of jump-then-pause. MarkerView takes a plain coordinate, not an
// Animated value, so the tween drives a listener into plain state rather
// than an animated style.
function useSmoothedLocation(target: { lat: number; lng: number } | null, durationMs = 4000) {
  const [display, setDisplay] = useState(target);
  const anim = useRef(new Animated.ValueXY()).current;
  const lastRef = useRef(target);

  useEffect(() => {
    if (!target) {
      lastRef.current = null;
      setDisplay(null);
      return;
    }
    const from = lastRef.current;
    lastRef.current = target;

    // No previous fix yet, or a jump too large to be the same trip (roughly
    // 2km+) — snap rather than gliding a dot across half the map.
    if (!from || roughDegreeDistance(from, target) > 0.02) {
      setDisplay(target);
      return;
    }

    anim.setValue({ x: from.lng, y: from.lat });
    const id = anim.addListener(({ x, y }) => setDisplay({ lat: y, lng: x }));
    Animated.timing(anim, {
      toValue: { x: target.lng, y: target.lat },
      duration: durationMs,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();
    return () => anim.removeListener(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.lat, target?.lng]);

  return display;
}

export interface PickerStop {
  lat: number | null;
  lng: number | null;
  kind: StopKind;
}

// Read-only overview of an errand's stops (and, if assigned, the runner's
// last-known position) — used on the tracking screen. New Errand's own
// location entry uses LocationSearchModal's full-screen search-then-map
// flow instead, not this.
export function LocationPickerMap({
  stops,
  runnerLocation = null,
  height = 200,
}: {
  stops: PickerStop[];
  runnerLocation?: { lat: number; lng: number } | null;
  height?: number;
}) {
  const placed = stops
    .map((stop, index) => ({ ...stop, index }))
    .filter((stop): stop is PickerStop & { index: number; lat: number; lng: number } =>
      stop.lat != null && stop.lng != null,
    );

  // The marker glides on this; the camera bounds below stay keyed off the
  // raw, un-smoothed value — re-fitting the camera on every glide frame
  // (not just every real update) would re-snap the view and fight any pan/
  // zoom the customer is mid-gesture on, the same issue boundsKey's own
  // memoization comment already guards against.
  const smoothedRunnerLocation = useSmoothedLocation(runnerLocation);

  const boundsPoints = runnerLocation ? [...placed, { lat: runnerLocation.lat, lng: runnerLocation.lng }] : placed;

  // Every value fed to the Camera below is a fresh object/array on every
  // render (this component re-renders often — a live runner-location update
  // arrives every few seconds) — without memoizing on the actual numbers,
  // Mapbox treated each render as a fresh "fly to" command and kept
  // re-snapping the view, fighting any pinch-zoom or pan the user was mid
  // gesture on. Same root cause as LocationSearchModal's camera flicker.
  const boundsKey = boundsPoints.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|");
  const cameraBounds = useMemo(() => {
    if (boundsPoints.length < 2) return null;
    return {
      ne: [Math.max(...boundsPoints.map((s) => s.lng)), Math.max(...boundsPoints.map((s) => s.lat))] as [
        number,
        number,
      ],
      sw: [Math.min(...boundsPoints.map((s) => s.lng)), Math.min(...boundsPoints.map((s) => s.lat))] as [
        number,
        number,
      ],
      paddingLeft: 50,
      paddingRight: 50,
      paddingTop: 50,
      paddingBottom: 50,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey]);
  const singleCenter = useMemo<[number, number] | null>(
    () => (boundsPoints.length === 1 ? [boundsPoints[0].lng, boundsPoints[0].lat] : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boundsKey],
  );

  const placedKey = placed.map((s) => `${s.lat},${s.lng}`).join("|");

  // Straight-line fallback, in stop order — used only while the real driving
  // route is loading, or if the Directions API call fails outright.
  const straightLineGeoJSON = useMemo(() => {
    if (placed.length < 2) return null;
    return {
      type: "Feature" as const,
      geometry: { type: "LineString" as const, coordinates: placed.map((s) => [s.lng, s.lat]) },
      properties: {},
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placedKey]);

  // The actual road-following route (curves, turns — not a straight line),
  // fetched from Mapbox's own Directions API rather than approximated —
  // keyed only on the STOPS, not the runner's live location, so a location
  // ping every few seconds doesn't re-fetch a route that hasn't changed.
  const [drivingRouteGeoJSON, setDrivingRouteGeoJSON] = useState<typeof straightLineGeoJSON>(null);
  useEffect(() => {
    if (placed.length < 2) {
      setDrivingRouteGeoJSON(null);
      return;
    }
    let cancelled = false;
    const coords = placed.map((s) => `${s.lng},${s.lat}`).join(";");
    const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
    fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${coords}?geometries=geojson&overview=full&access_token=${token}`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const geometry = data?.routes?.[0]?.geometry;
        setDrivingRouteGeoJSON(geometry ? { type: "Feature", geometry, properties: {} } : null);
      })
      .catch(() => {
        if (!cancelled) setDrivingRouteGeoJSON(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placedKey]);

  const routeGeoJSON = drivingRouteGeoJSON ?? straightLineGeoJSON;
  const isRealRoute = drivingRouteGeoJSON != null;

  return (
    <View style={[styles.container, { height }]}>
      <MapView
        style={styles.map}
        styleURL={Mapbox.StyleURL.Light}
        scaleBarEnabled={false}
        compassEnabled={false}
        attributionEnabled={false}
        logoEnabled={false}
        zoomEnabled
        scrollEnabled
        pitchEnabled={false}
      >
        {cameraBounds ? (
          <Camera bounds={cameraBounds} animationDuration={500} />
        ) : singleCenter ? (
          <Camera centerCoordinate={singleCenter} zoomLevel={14} animationDuration={500} />
        ) : (
          <Camera centerCoordinate={ADDIS_ABABA_CENTER} zoomLevel={11.5} />
        )}

        {routeGeoJSON &&
          (isRealRoute ? (
            // A soft multi-layer glow (wide + faint, stacked down to narrow +
            // solid) instead of a flat casing — the same effect a neon/glow
            // line uses, built from stacked translucent widths since Mapbox
            // GL has no real blur filter for a vector line.
            <ShapeSource id="route" shape={routeGeoJSON}>
              <LineLayer
                id="route-glow-outer"
                style={{ lineColor: COLORS.amber, lineWidth: 20, lineOpacity: 0.12, lineCap: "round", lineJoin: "round" }}
              />
              <LineLayer
                id="route-glow-mid"
                style={{ lineColor: COLORS.amber, lineWidth: 12, lineOpacity: 0.22, lineCap: "round", lineJoin: "round" }}
              />
              <LineLayer
                id="route-glow-inner"
                style={{ lineColor: COLORS.amber, lineWidth: 8, lineOpacity: 0.35, lineCap: "round", lineJoin: "round" }}
              />
              <LineLayer
                id="route-line"
                style={{ lineColor: COLORS.amber, lineWidth: 4, lineCap: "round", lineJoin: "round" }}
              />
            </ShapeSource>
          ) : (
            <ShapeSource id="route" shape={routeGeoJSON}>
              <LineLayer
                id="route-line"
                style={{
                  lineColor: COLORS.amber,
                  lineWidth: 3,
                  lineDasharray: [2, 1.6],
                  lineCap: "round",
                  lineJoin: "round",
                  lineOpacity: 0.6,
                }}
              />
            </ShapeSource>
          ))}

        {placed.map((stop) => (
          // Ionicons' "location" glyph has some transparent padding below
          // its visual tip (normal for icon-font glyphs), so anchoring flat
          // at 1.0 put the glyph's bounding-box edge at the coordinate, not
          // the pin's actual point — only really visible once zoomed out
          // enough that the gap isn't lost in the pin's own size. 0.93 lines
          // the visual tip up with the coordinate.
          <MarkerView key={stop.index} coordinate={[stop.lng, stop.lat]} anchor={{ x: 0.5, y: 0.93 }}>
            <Ionicons
              name="location"
              size={38}
              color={stop.kind === "dropoff" ? COLORS.amber : COLORS.navy}
              style={styles.pinShadow}
            />
          </MarkerView>
        ))}

        {smoothedRunnerLocation && (
          <MarkerView
            coordinate={[smoothedRunnerLocation.lng, smoothedRunnerLocation.lat]}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={[styles.pin, styles.runnerPin]}>
              <Ionicons name="bicycle" size={14} color={COLORS.white} />
            </View>
          </MarkerView>
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: "hidden" },
  map: { flex: 1 },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.white,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  runnerPin: { backgroundColor: COLORS.slate },
  pinShadow: {
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
});
