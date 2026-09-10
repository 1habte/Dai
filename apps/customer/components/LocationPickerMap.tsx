import { COLORS } from "../lib/theme";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Mapbox, { Camera, LineLayer, MapView, MarkerView, ShapeSource } from "@rnmapbox/maps";
import type { StopKind } from "../lib/errands";

// Used whenever no stop has coordinates yet — keeps the map from opening on
// (0, 0) in the ocean.
const ADDIS_ABABA_CENTER: [number, number] = [38.7635, 9.005];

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
          <MarkerView key={stop.index} coordinate={[stop.lng, stop.lat]} anchor={{ x: 0.5, y: 1 }}>
            <Ionicons
              name="location"
              size={38}
              color={stop.kind === "dropoff" ? COLORS.amber : COLORS.navy}
              style={styles.pinShadow}
            />
          </MarkerView>
        ))}

        {runnerLocation && (
          <MarkerView coordinate={[runnerLocation.lng, runnerLocation.lat]} anchor={{ x: 0.5, y: 0.5 }}>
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
