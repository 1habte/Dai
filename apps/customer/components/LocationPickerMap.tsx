import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Mapbox, { Camera, MapView, MarkerView } from "@rnmapbox/maps";
import type { StopKind } from "../lib/errands";

const COLORS = { navy: "#031B35", amber: "#FE5601", white: "#FFFFFF", slate: "#6D7278" };

// Used whenever no stop has coordinates yet — keeps the map from opening on
// (0, 0) in the ocean.
const ADDIS_ABABA_CENTER: [number, number] = [38.7635, 9.005];

export interface PickerStop {
  lat: number | null;
  lng: number | null;
  kind: StopKind;
}

export function LocationPickerMap({
  stops,
  activeIndex = -1,
  onMapPress,
  runnerLocation = null,
  height = 260,
}: {
  stops: PickerStop[];
  activeIndex?: number;
  onMapPress?: (lat: number, lng: number) => void;
  // Last-known position from the errand's most recent fetch — not a live
  // subscription, so this is only ever a single static point, never
  // animated or polled. Rendered distinctly from pickup/dropoff pins.
  runnerLocation?: { lat: number; lng: number } | null;
  height?: number;
}) {
  const placed = stops
    .map((stop, index) => ({ ...stop, index }))
    .filter((stop): stop is PickerStop & { index: number; lat: number; lng: number } =>
      stop.lat != null && stop.lng != null,
    );

  const boundsPoints = runnerLocation ? [...placed, { lat: runnerLocation.lat, lng: runnerLocation.lng }] : placed;

  return (
    <View style={[styles.container, { height }]}>
      <MapView
        style={styles.map}
        styleURL={Mapbox.StyleURL.Street}
        scaleBarEnabled={false}
        onPress={
          onMapPress
            ? (feature) => {
                const [lng, lat] = (feature.geometry as GeoJSON.Point).coordinates;
                onMapPress(lat, lng);
              }
            : undefined
        }
      >
        {boundsPoints.length >= 2 ? (
          <Camera
            bounds={{
              ne: [Math.max(...boundsPoints.map((s) => s.lng)), Math.max(...boundsPoints.map((s) => s.lat))],
              sw: [Math.min(...boundsPoints.map((s) => s.lng)), Math.min(...boundsPoints.map((s) => s.lat))],
              paddingLeft: 50,
              paddingRight: 50,
              paddingTop: 50,
              paddingBottom: 50,
            }}
            animationDuration={500}
          />
        ) : boundsPoints.length === 1 ? (
          <Camera centerCoordinate={[boundsPoints[0].lng, boundsPoints[0].lat]} zoomLevel={14} animationDuration={500} />
        ) : (
          <Camera centerCoordinate={ADDIS_ABABA_CENTER} zoomLevel={11.5} />
        )}

        {placed.map((stop) => (
          <MarkerView key={stop.index} coordinate={[stop.lng, stop.lat]} anchor={{ x: 0.5, y: 0.5 }}>
            <View
              style={[
                styles.pin,
                { backgroundColor: stop.kind === "dropoff" ? COLORS.amber : COLORS.navy },
                stop.index === activeIndex && styles.pinActive,
              ]}
            >
              <Text style={styles.pinText}>{stop.index + 1}</Text>
            </View>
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
  container: { borderRadius: 16, overflow: "hidden" },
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
  pinActive: { borderColor: COLORS.amber, transform: [{ scale: 1.15 }] },
  runnerPin: { backgroundColor: COLORS.slate },
  pinText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
});
