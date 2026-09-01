export interface AddressSuggestion {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

// Real type-ahead suggestions as the customer types — expo-location's
// on-device geocoder only returns a single best-guess match with no
// alternatives, which isn't enough for a proper autocomplete dropdown. This
// is the one place the app calls Mapbox's own API rather than expo-location,
// specifically because suggestions are what it's good at.
export async function autocompleteAddress(query: string): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
  // Built by hand rather than URLSearchParams — Hermes (React Native's JS
  // engine) doesn't provide that as a global, so this was silently throwing
  // on every keystroke and never showing a single suggestion.
  const params = [
    `access_token=${encodeURIComponent(token)}`,
    "proximity=38.7635,9.005",
    "country=et",
    "limit=5",
  ].join("&");

  const res = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json?${params}`,
  );
  if (!res.ok) return [];

  const data: { features?: { id: string; place_name: string; center: [number, number] }[] } =
    await res.json();
  return (data.features ?? []).map((f) => ({
    id: f.id,
    label: f.place_name,
    lat: f.center[1],
    lng: f.center[0],
  }));
}
