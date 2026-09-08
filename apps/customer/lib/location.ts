import * as Location from "expo-location";
import { resumeGuard } from "./appResumeGuard";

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
  // The permission prompt below is a separate Android activity taking
  // foreground — without this guard, the app's own "reset to Home on
  // resume" effect (app/_layout.tsx) mistakes that for the user switching
  // away and back, and wipes out whatever flow called this (e.g. mid Add an
  // Address) the instant the dialog closes.
  resumeGuard.suppressed = true;
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      throw new Error("Location permission denied — enable it in your phone's settings to use this.");
    }

    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude: lat, longitude: lng } = position.coords;
    // A raw coordinate string ("9.00000, 38.76350") used to be the fallback
    // here — it reads as a flash of stray digits/zeros when the on-device
    // geocoder briefly returns nothing before a retry succeeds.
    const label = (await reverseGeocodeLabel(lat, lng)) ?? "Selected location";
    return { lat, lng, label };
  } finally {
    resumeGuard.suppressed = false;
  }
}

// Reverse geocodes an arbitrary map-tapped/dragged coordinate — same
// on-device geocoder as getCurrentLocation, just not tied to the device's
// own position.
export async function reverseGeocode(lat: number, lng: number): Promise<LocationResult> {
  // A raw coordinate string ("9.00000, 38.76350") used to be the fallback
  // here — it reads as a flash of stray digits/zeros when the on-device
  // geocoder briefly returns nothing before a retry succeeds.
  const label = (await reverseGeocodeLabel(lat, lng)) ?? "Selected location";
  return { lat, lng, label };
}
