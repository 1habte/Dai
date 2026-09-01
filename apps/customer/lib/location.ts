import * as Location from "expo-location";

export interface LocationResult {
  lat: number;
  lng: number;
  label: string;
}

async function reverseGeocodeLabel(lat: number, lng: number): Promise<string | null> {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (!place) return null;
    const parts = [place.name, place.street, place.district ?? place.subregion, place.city].filter(
      (part): part is string => !!part,
    );
    return parts.length > 0 ? [...new Set(parts)].join(", ") : null;
  } catch {
    return null;
  }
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
  const label = (await reverseGeocodeLabel(lat, lng)) ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  return { lat, lng, label };
}

// Reverse geocodes an arbitrary map-tapped/dragged coordinate — same
// on-device geocoder as getCurrentLocation, just not tied to the device's
// own position.
export async function reverseGeocode(lat: number, lng: number): Promise<LocationResult> {
  const label = (await reverseGeocodeLabel(lat, lng)) ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  return { lat, lng, label };
}

// Forward geocoding via the OS's native geocoder (Google Play services on
// Android, Apple's on iOS) — no Mapbox Geocoding API call needed, keeping
// Mapbox usage limited to map tile rendering. Returns null rather than
// throwing when nothing matches, so callers can show "No results" inline.
export async function searchAddress(query: string): Promise<LocationResult | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const results = await Location.geocodeAsync(trimmed);
  const [match] = results;
  if (!match) return null;

  const { latitude: lat, longitude: lng } = match;
  const label = (await reverseGeocodeLabel(lat, lng)) ?? trimmed;
  return { lat, lng, label };
}
