import * as Location from "expo-location";

export interface LocationResult {
  lat: number;
  lng: number;
  label: string;
}

// Real device GPS + on-device reverse geocoding (works without any Mapbox/
// geocoding-service token). Throws with a message suitable for direct
// display if permission is denied or location can't be determined.
export async function getCurrentLocation(): Promise<LocationResult> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Location permission denied — enable it in your phone's settings to use this.");
  }

  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const { latitude: lat, longitude: lng } = position.coords;

  let label = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (place) {
      const parts = [place.name, place.street, place.district ?? place.subregion, place.city].filter(
        (part): part is string => !!part,
      );
      if (parts.length > 0) label = [...new Set(parts)].join(", ");
    }
  } catch {
    // Reverse geocoding failed — the raw coordinates above are still a real,
    // usable location, just not human-readable yet.
  }

  return { lat, lng, label };
}
