import { StyleSheet, View } from "react-native";
import Mapbox, { Camera, MapView, PointAnnotation } from "@rnmapbox/maps";

const COLORS = { navy: "#031B35", amber: "#FE5601", white: "#FFFFFF" };

// Shown only after a location is already set (via search or GPS), so the
// customer can nudge the exact pin — never a big always-visible map, per
// explicit feedback that the search-and-tap flow felt cluttered.
export function AdjustablePinMap({
  lat,
  lng,
  onChange,
  height = 160,
}: {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  height?: number;
}) {
  return (
    <View style={[styles.container, { height }]}>
      <MapView
        style={styles.map}
        styleURL={Mapbox.StyleURL.Light}
        scaleBarEnabled={false}
        compassEnabled={false}
        attributionEnabled={false}
        logoEnabled={false}
      >
        <Camera centerCoordinate={[lng, lat]} zoomLevel={16} animationDuration={200} />
        <PointAnnotation
          id="adjustable-pin"
          coordinate={[lng, lat]}
          draggable
          onDragEnd={(feature) => {
            const [newLng, newLat] = feature.geometry.coordinates;
            onChange(newLat, newLng);
          }}
        >
          <View style={styles.pin} />
        </PointAnnotation>
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 14, overflow: "hidden" },
  map: { flex: 1 },
  pin: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.amber,
    borderWidth: 3,
    borderColor: COLORS.white,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
});
