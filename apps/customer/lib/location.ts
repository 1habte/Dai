import * as Location from "expo-location";
import { OpenLocationCode } from "open-location-code";
import { resumeGuard } from "./appResumeGuard";

export interface LocationResult {
  lat: number;
  lng: number;
  label: string;
}

const olc = new OpenLocationCode();
// Center of Addis Ababa — used only to shorten the Plus Code (e.g. "2QQ8+WG"
// instead of the full "6GXW2QQ8+WG") for anything inside the city; outside
// that range shorten() just hands back the full code unchanged.
const ADDIS_ABABA_CENTER = { lat: 9.005, lng: 38.7636 };

// A Plus Code encodes the exact coordinate into a short, offline-computable
// grid reference — no geocoding data required at all, so it's exact even in
// areas Mapbox/Google have no address data for (most of Addis Ababa). This
// is the "MX+2PM"-style code Google Maps itself falls back to in the same
// situation; anyone (a runner, Google Maps, another OLC decoder) can turn it
// straight back into the precise point.
function plusCode(lat: number, lng: number): string {
  return olc.shorten(olc.encode(lat, lng), ADDIS_ABABA_CENTER.lat, ADDIS_ABABA_CENTER.lng);
}

// Feature types precise enough on their own — anything broader (locality,
// neighborhood, place, region...) means Mapbox only has area-level data for
// this point, so the label gets a Plus Code prefixed to still pin an exact
// spot instead of just naming the general area.
const PRECISE_PLACE_TYPES = new Set(["address", "poi"]);

// Mapbox's geocoder (the same one autocompleteAddress already uses for
// forward search) actually has real coverage in Addis Ababa — the device's
// own on-device geocoder below routinely comes back empty here, which is
// what was showing up as the bare "Selected location" fallback on every
// dragged pin instead of a real address.
async function mapboxReverseGeocode(lat: number, lng: number): Promise<{ label: string; precise: boolean } | null> {
  try {
    const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
    const params = [`access_token=${encodeURIComponent(token)}`, "country=et", "limit=1"].join("&");
    const res = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?${params}`);
    if (!res.ok) return null;
    const data: { features?: { place_name: string; place_type?: string[] }[] } = await res.json();
    const feature = data.features?.[0];
    if (!feature) return null;
    const precise = feature.place_type?.some((t) => PRECISE_PLACE_TYPES.has(t)) ?? false;
    return { label: feature.place_name, precise };
  } catch {
    return null;
  }
}

// The device's own on-device geocoder — kept as a fallback in case Mapbox's
// request fails outright (no network to Mapbox specifically, rate limit,
// etc.), not as the primary source. It doesn't expose a precision/place-type
// signal the way Mapbox's response does, so its result always gets a Plus
// Code attached too.
async function onDeviceReverseGeocode(lat: number, lng: number): Promise<string | null> {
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

async function reverseGeocodeLabel(lat: number, lng: number): Promise<string> {
  const code = plusCode(lat, lng);
  const mapbox = await mapboxReverseGeocode(lat, lng);
  if (mapbox) return mapbox.precise ? mapbox.label : `${code}, ${mapbox.label}`;

  const onDevice = await onDeviceReverseGeocode(lat, lng);
  return onDevice ? `${code}, ${onDevice}` : code;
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
    const label = await reverseGeocodeLabel(lat, lng);
    return { lat, lng, label };
  } finally {
    resumeGuard.suppressed = false;
  }
}

// Reverse geocodes an arbitrary map-tapped/dragged coordinate — same
// on-device geocoder as getCurrentLocation, just not tied to the device's
// own position.
export async function reverseGeocode(lat: number, lng: number): Promise<LocationResult> {
  const label = await reverseGeocodeLabel(lat, lng);
  return { lat, lng, label };
}
