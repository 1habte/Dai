import { COLORS, SHADOW } from "../lib/theme";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Camera, LineLayer, MapView, MarkerView, ShapeSource } from "@rnmapbox/maps";
import mutedStyle from "../assets/map-style-muted.json";

// Used only until the runner's own GPS fix arrives — keeps the map from
// opening on (0, 0) in the ocean.
const ADDIS_ABABA_CENTER: [number, number] = [38.7635, 9.005];

// A warm-neutral edit of Mapbox's own light-v11 style (same sources/sprite/
// glyphs, only fill/line/label colors touched) — the stock Light style's
// cool blue-grey competed with the brand's red accent instead of receding
// behind it. Stringified once at module scope since MapView's `styleJSON`
// prop wants a string, not the parsed style object.
const MUTED_STYLE_JSON = JSON.stringify(mutedStyle);

export interface RunnerMapStop {
  id: string;
  lat: number;
  lng: number;
  type: "pickup" | "dropoff" | "service_location";
  completedAt: string | null;
}

// The runner's own live position, always shown with a pin — plus, when an
// active job is passed in, every stop and a real driving route from wherever
// the runner is right now to the next one still outstanding.
export function RunnerMap({
  myLocation,
  stops = [],
  height,
  statusLabel,
}: {
  myLocation: { lat: number; lng: number } | null;
  stops?: RunnerMapStop[];
  height?: number;
  statusLabel?: string;
}) {
  const nextStop = stops.find((s) => !s.completedAt) ?? null;

  const boundsPoints = useMemo(() => {
    const points: { lat: number; lng: number }[] = [];
    if (myLocation) points.push(myLocation);
    for (const s of stops) points.push({ lat: s.lat, lng: s.lng });
    return points;
  }, [myLocation, stops]);

  // Every value fed to Camera below is a fresh object on every render
  // (myLocation updates every few seconds) — memoizing on the actual
  // coordinate values, not object identity, keeps Mapbox from treating each
  // render as a fresh "fly to" and fighting the driver's own pan/zoom.
  const boundsKey = boundsPoints.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|");
  const cameraBounds = useMemo(() => {
    if (boundsPoints.length < 2) return null;
    return {
      ne: [Math.max(...boundsPoints.map((p) => p.lng)), Math.max(...boundsPoints.map((p) => p.lat))] as [
        number,
        number,
      ],
      sw: [Math.min(...boundsPoints.map((p) => p.lng)), Math.min(...boundsPoints.map((p) => p.lat))] as [
        number,
        number,
      ],
      paddingLeft: 60,
      paddingRight: 60,
      paddingTop: 80,
      paddingBottom: 80,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey]);
  const singleCenter = useMemo<[number, number] | null>(
    () => (myLocation && stops.length === 0 ? [myLocation.lng, myLocation.lat] : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [myLocation?.lat, myLocation?.lng, stops.length],
  );

  // The real driving route from here to the next outstanding stop — fetched
  // from Mapbox's Directions API, not approximated, so it actually follows
  // roads. Re-fetches when the destination changes or the runner has moved
  // meaningfully (a raw straight-line distance check, cheap enough to run on
  // every position tick without needing its own debounce).
  const [routeGeoJSON, setRouteGeoJSON] = useState<GeoJSON.Feature<GeoJSON.LineString> | null>(null);
  useEffect(() => {
    if (!myLocation || !nextStop) {
      setRouteGeoJSON(null);
      return;
    }
    let cancelled = false;
    const coords = `${myLocation.lng},${myLocation.lat};${nextStop.lng},${nextStop.lat}`;
    const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
    fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${coords}?geometries=geojson&overview=full&access_token=${token}`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const geometry = data?.routes?.[0]?.geometry;
        setRouteGeoJSON(geometry ? { type: "Feature", geometry, properties: {} } : null);
      })
      .catch(() => {
        if (!cancelled) setRouteGeoJSON(null);
      });
    return () => {
      cancelled = true;
    };
    // Re-run when the runner has moved roughly 30+ meters (~0.0003°) or the
    // destination itself changes — not on every sub-meter GPS jitter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    nextStop?.id,
    myLocation ? Math.round(myLocation.lat / 0.0003) : null,
    myLocation ? Math.round(myLocation.lng / 0.0003) : null,
  ]);

  return (
    <View style={[styles.container, height ? { height } : styles.flexFill]}>
      <MapView
        style={styles.map}
        styleJSON={MUTED_STYLE_JSON}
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
          <Camera centerCoordinate={singleCenter} zoomLevel={15.5} animationDuration={500} />
        ) : (
          <Camera centerCoordinate={ADDIS_ABABA_CENTER} zoomLevel={11.5} />
        )}

        {routeGeoJSON && (
          <ShapeSource id="runner-route" shape={routeGeoJSON}>
            <LineLayer
              id="runner-route-casing"
              style={{ lineColor: COLORS.white, lineWidth: 8, lineCap: "round", lineJoin: "round" }}
            />
            <LineLayer
              id="runner-route-line"
              style={{ lineColor: COLORS.amber, lineWidth: 5, lineCap: "round", lineJoin: "round" }}
            />
          </ShapeSource>
        )}

        {stops.map((stop, i) => (
          <MarkerView key={stop.id} coordinate={[stop.lng, stop.lat]} anchor={{ x: 0.5, y: 0.5 }}>
            <View
              style={[
                styles.stopPin,
                { backgroundColor: stop.type === "dropoff" ? COLORS.amber : COLORS.navy },
                stop.completedAt != null && styles.stopPinDone,
              ]}
            >
              {stop.completedAt != null ? (
                <Ionicons name="checkmark" size={13} color={COLORS.white} />
              ) : (
                <Text style={styles.stopPinText}>{i + 1}</Text>
              )}
            </View>
          </MarkerView>
        ))}

        {myLocation && (
          <MarkerView coordinate={[myLocation.lng, myLocation.lat]} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.selfMarkerWrap}>
              <View style={styles.selfPinRing}>
                <View style={styles.selfPin} />
              </View>
              {statusLabel && (
                <View style={styles.selfLabelPill}>
                  <Text style={styles.selfLabelText}>{statusLabel}</Text>
                </View>
              )}
            </View>
          </MarkerView>
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: "hidden" },
  flexFill: { flex: 1 },
  map: { flex: 1 },
  stopPin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.white,
    ...SHADOW.heavy,
  },
  stopPinDone: { opacity: 0.5 },
  stopPinText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  selfMarkerWrap: { alignItems: "center" },
  selfLabelPill: {
    marginTop: 6,
    backgroundColor: COLORS.navy,
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 9,
    ...SHADOW.heavy,
  },
  selfLabelText: { color: COLORS.white, fontSize: 10.5, fontWeight: "800" },
  selfPinRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(242,43,29,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  selfPin: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.amber,
    borderWidth: 3,
    borderColor: COLORS.white,
  },
});
