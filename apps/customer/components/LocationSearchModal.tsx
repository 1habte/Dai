import { COLORS, RADIUS, SHADOW, FONT } from "../lib/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Mapbox, { MapView } from "@rnmapbox/maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getCurrentLocation, reverseGeocode } from "../lib/location";
import { autocompleteAddress, AddressSuggestion } from "../lib/mapboxSearch";
import { LoadingDots } from "./LoadingDots";
import { MapPinIcon } from "./icons/MapPinIcon";

const PIN_SIZE = 36;

// Mapbox's first onRegionDidChange after a MapView mounts routinely fires
// with an uninitialized (0,0) coordinate before the camera has actually
// settled to its real center — miles off the coast of Africa, nowhere near
// Addis Ababa. Reverse-geocoding that briefly flashed a bogus Plus Code
// ("6FG22222+22", decoding to lat/lng ~0) before the real address arrived a
// moment later. Addis Ababa is nowhere near either 0° line, so treat a
// region-change that close to (0,0) as noise and just wait for the next one.
function isBogusOrigin(lat: number, lng: number): boolean {
  return Math.abs(lat) < 1 && Math.abs(lng) < 1;
}

export interface PickedLocation {
  lat: number;
  lng: number;
  label: string;
}

export interface QuickAddress {
  id: string;
  label: string;
  fullLabel: string;
  lat: number;
  lng: number;
}

function iconForLabel(label: string): keyof typeof Ionicons.glyphMap {
  const lower = label.toLowerCase();
  if (lower === "home") return "home-outline";
  if (lower === "work") return "briefcase-outline";
  return "bookmark-outline";
}

// Full-screen search → map-adjust flow, matching how Yango/Uber-style apps
// do it: the keyboard covering an inline suggestions list (what this
// replaced) made half the results unreachable. The map phase uses a pin
// fixed at screen-center with the map panning underneath it, rather than a
// draggable marker — reading the map's own center on settle is far less
// fiddly on a small screen than trying to grab a small marker precisely.
export function LocationSearchModal({
  visible,
  prompt,
  initialCenter = null,
  savedAddresses = [],
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  prompt: string;
  // When set, opens straight into the map-adjust phase on this point instead
  // of search — used by "Adjust pin" on an already-resolved stop.
  initialCenter?: PickedLocation | null;
  // Shown as quick-select rows above the search results — tapping one skips
  // straight to the map-adjust phase, same as tapping a search suggestion.
  savedAddresses?: QuickAddress[];
  onCancel: () => void;
  onConfirm: (result: PickedLocation) => void;
}) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<"search" | "map">("search");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [locating, setLocating] = useState(false);
  const [center, setCenter] = useState<PickedLocation | null>(null);
  // The camera only ever gets told to move here — tapping a search result or
  // "current location" flies it to that spot. Panning the map to fine-adjust
  // (which keeps the pin fixed at screen-center, per the Yango-style flow)
  // moves the camera natively through the user's own gesture; re-feeding
  // that same coordinate straight back into the Camera's controlled prop on
  // every settle was fighting the gesture mid-pan and causing a visible
  // flicker, so `center` (which DOES update on every pan) no longer drives
  // the camera at all — only this does.
  const [cameraCenter, setCameraCenter] = useState<PickedLocation | null>(null);
  // Only the deliberate "jump to a place" actions (search pick, current
  // location) force this zoom level — tap-to-place re-asserts whatever the
  // user is currently zoomed to (see zoomRef below) instead, so recentering
  // on a tap doesn't also snap the zoom back in.
  const [cameraZoom, setCameraZoom] = useState(16);
  const zoomRef = useRef(16);
  const [resolving, setResolving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Panning quickly fires onMapSettled several times before the earlier
  // geocode calls resolve — without tracking which is newest, a slow
  // response for an earlier pin position could land after a faster one for
  // the current position and overwrite it, showing an address for
  // somewhere the pin isn't on anymore.
  const geocodeRequestRef = useRef(0);
  // Mapbox's onRegionDidChange can fire several times in quick succession
  // during one continuous pan (each intermediate settle, not just the
  // final one) — firing a reverse-geocode call and flipping `resolving`
  // true/false for every single one made the bottom bar's address text and
  // spinner visibly flicker while panning. Debouncing the actual geocode
  // call to the last event in a burst keeps the pin's raw lat/lng tracking
  // the pan live, while the address lookup (and its loading state) only
  // fires once panning actually pauses.
  const geocodeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A plain `[cameraCenter.lng, cameraCenter.lat]` literal is a brand-new
  // array on every render — Mapbox's Camera doesn't do a value-equality
  // check on centerCoordinate, so it was re-issuing a "fly to" command on
  // every unrelated re-render this modal did while the user panned (each
  // pan settle updates `center`/`resolving`, both of which live in this
  // same component), fighting the user's own gesture and reading as a
  // flicker. Memoizing on the actual lat/lng keeps the array reference
  // stable unless the coordinate itself changes.
  const cameraCoordinate = useMemo<[number, number] | null>(
    () => (cameraCenter ? [cameraCenter.lng, cameraCenter.lat] : null),
    [cameraCenter?.lat, cameraCenter?.lng],
  );

  useEffect(() => {
    if (!visible) return;
    if (initialCenter) {
      setPhase("map");
      setCenter(initialCenter);
      setCameraCenter(initialCenter);
      setCameraZoom(16);
    } else {
      setPhase("search");
      setCenter(null);
      setCameraCenter(null);
    }
    setQuery("");
    setSuggestions([]);
  }, [visible, initialCenter]);

  function onQueryChange(text: string) {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (text.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSuggestions(await autocompleteAddress(text));
    }, 350);
  }

  function pickSuggestion(s: AddressSuggestion) {
    const loc = { lat: s.lat, lng: s.lng, label: s.label };
    setCenter(loc);
    setCameraCenter(loc);
    setCameraZoom(16);
    setPhase("map");
  }

  async function useCurrentLocation() {
    setLocating(true);
    try {
      const loc = await getCurrentLocation();
      setCenter(loc);
      setCameraCenter(loc);
      setCameraZoom(16);
      setPhase("map");
    } catch {
      // Silently ignored — the search box is still right there as a fallback.
    } finally {
      setLocating(false);
    }
  }

  // Stable across renders (was a fresh inline arrow function passed straight
  // to onRegionDidChange before) — MapView treating a new event-handler
  // reference as a prop change on every render was a second, independent
  // source of the map re-settling/flickering, on top of the Camera-array
  // issue fixed above.
  const onMapSettled = useCallback((lat: number, lng: number) => {
    if (isBogusOrigin(lat, lng)) return;
    // The pin's own position (and thus the map) tracks every settle event
    // immediately — only the network geocode + its loading state are
    // debounced below.
    setCenter((prev) => (prev ? { ...prev, lat, lng } : { lat, lng, label: "" }));

    if (geocodeDebounceRef.current) clearTimeout(geocodeDebounceRef.current);
    geocodeDebounceRef.current = setTimeout(async () => {
      const requestId = ++geocodeRequestRef.current;
      setResolving(true);
      try {
        const loc = await reverseGeocode(lat, lng);
        if (geocodeRequestRef.current !== requestId) return;
        setCenter({ lat, lng, label: loc.label });
      } finally {
        if (geocodeRequestRef.current === requestId) setResolving(false);
      }
    }, 250);
  }, []);

  const onRegionDidChange = useCallback(
    (feature: { geometry: { coordinates: number[] }; properties: { zoomLevel: number } }) => {
      const [lng, lat] = feature.geometry.coordinates;
      if (typeof feature.properties?.zoomLevel === "number") {
        zoomRef.current = feature.properties.zoomLevel;
      }
      onMapSettled(lat, lng);
    },
    [onMapSettled],
  );

  // Tapping anywhere on the map flies the (screen-center-fixed) pin's camera
  // straight to that point — panning to fine-adjust from there still works
  // exactly as before. Re-asserting the zoom the user is already at (instead
  // of a fixed zoomLevel) keeps this a plain recenter — forcing zoomLevel 16
  // here made every tap feel like it was zooming back in whenever you'd
  // zoomed out further than that first.
  const onMapPress = useCallback((feature: { geometry: { coordinates: number[] } }) => {
    const [lng, lat] = feature.geometry.coordinates;
    setCameraCenter({ lat, lng, label: "" });
    setCameraZoom(zoomRef.current);
  }, []);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {phase === "search" ? (
          <>
            <View style={styles.searchHeader}>
              <Pressable onPress={onCancel} hitSlop={10}>
                <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
              </Pressable>
              <Text style={styles.searchHeaderTitle} numberOfLines={1}>
                {prompt}
              </Text>
            </View>

            <View style={styles.searchInputRow}>
              <Ionicons name="search" size={17} color={COLORS.slate} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search an address"
                placeholderTextColor="#9AA6B2"
                value={query}
                onChangeText={onQueryChange}
                autoFocus
                returnKeyType="search"
              />
            </View>

            <Pressable style={styles.currentLocationRow} onPress={useCurrentLocation} disabled={locating}>
              {locating ? (
                <LoadingDots size={5} />
              ) : (
                <>
                  <Ionicons name="locate" size={17} color={COLORS.amber} />
                  <Text style={styles.currentLocationText}>Use my current location</Text>
                </>
              )}
            </Pressable>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 20 + insets.bottom }}
            >
              {query.trim().length === 0 && savedAddresses.length > 0 && (
                <View style={styles.suggestionList}>
                  {savedAddresses.map((a) => (
                    <Pressable
                      key={a.id}
                      style={styles.suggestionRow}
                      onPress={() => pickSuggestion({ id: a.id, lat: a.lat, lng: a.lng, label: a.fullLabel })}
                    >
                      <Ionicons name={iconForLabel(a.label)} size={16} color={COLORS.amber} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.savedLabel}>{a.label}</Text>
                        <Text style={styles.suggestionText} numberOfLines={1}>
                          {a.fullLabel}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}

              <View style={styles.suggestionList}>
                {suggestions.map((s) => (
                  <Pressable key={s.id} style={styles.suggestionRow} onPress={() => pickSuggestion(s)}>
                    <Ionicons name="location-outline" size={16} color={COLORS.slate} />
                    <Text style={styles.suggestionText} numberOfLines={2}>
                      {s.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </>
        ) : (
          <>
            <MapView
              style={styles.map}
              styleURL={Mapbox.StyleURL.Street}
              scaleBarEnabled={false}
              compassEnabled={false}
              attributionEnabled={false}
              logoEnabled={false}
              onRegionDidChange={onRegionDidChange}
              onPress={onMapPress}
            >
              {cameraCoordinate && (
                <Mapbox.Camera centerCoordinate={cameraCoordinate} zoomLevel={cameraZoom} animationDuration={300} />
              )}
            </MapView>

            <View pointerEvents="none" style={styles.centerPinWrap}>
              <View style={styles.pinAnchor}>
                <View style={styles.pinIconWrap}>
                  <MapPinIcon size={PIN_SIZE} color={COLORS.amber} holeColor={COLORS.white} />
                </View>
              </View>
            </View>

            <View style={[styles.mapTopBar, { top: insets.top + 10 }]}>
              <Pressable
                style={styles.mapBackButton}
                onPress={() => (initialCenter ? onCancel() : setPhase("search"))}
              >
                <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
              </Pressable>
            </View>

            <Text style={styles.mapHint}>Move the map so the pin marks the exact spot</Text>

            <View style={[styles.mapBottomBar, { paddingBottom: 16 + insets.bottom }]}>
              <View style={styles.resolvedRow}>
                <Ionicons name="location" size={15} color={COLORS.amber} />
                {resolving && !center?.label ? (
                  // Only the very first lookup (nothing resolved yet at all)
                  // shows the spinner in place of text — every re-lookup
                  // after that (re-panning to adjust the pin) keeps showing
                  // the last known address in place and just swaps it for
                  // the new one once ready, instead of blanking it out to a
                  // spinner and back on every single settle, which is what
                  // actually read as the bottom bar "flickering".
                  <LoadingDots size={5} />
                ) : (
                  <Text style={styles.resolvedText} numberOfLines={2}>
                    {center?.label || "Locating…"}
                  </Text>
                )}
              </View>
              <Pressable
                style={[styles.confirmButton, (!center || resolving) && styles.confirmButtonDisabled]}
                onPress={() => center && onConfirm(center)}
                disabled={!center || resolving}
              >
                <Text style={styles.confirmButtonText}>Confirm Location</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  searchHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  searchHeaderTitle: { flex: 1, color: COLORS.navy, fontSize: 16, fontFamily: FONT.extrabold },
  searchInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 20,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  searchInput: { flex: 1, color: COLORS.navy, fontSize: 14 },
  currentLocationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 20,
    backgroundColor: "rgba(242,43,29,0.1)",
    borderWidth: 1,
    borderColor: "rgba(242,43,29,0.3)",
    borderRadius: 999,
    paddingVertical: 11,
    marginBottom: 16,
  },
  currentLocationText: { color: COLORS.amber, fontSize: 13.5, fontFamily: FONT.bold },
  suggestionList: { paddingHorizontal: 20 },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionText: { flex: 1, color: COLORS.navy, fontSize: 13.5 },
  savedLabel: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.bold, marginBottom: 1 },
  map: { flex: 1 },
  centerPinWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  // A zero-size anchor at the exact screen-center point — the pin icon is
  // positioned absolutely relative to it so the marker's actual tip (not
  // the icon's own bounding box) lines up with that point.
  pinAnchor: { width: 1, height: 1 },
  pinIconWrap: {
    position: "absolute",
    left: -PIN_SIZE / 2,
    bottom: -(PIN_SIZE * 2) / 24,
  },
  mapTopBar: { position: "absolute", left: 16 },
  mapBackButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  mapHint: {
    position: "absolute",
    alignSelf: "center",
    top: 60,
    backgroundColor: "rgba(24,24,24,0.85)",
    color: COLORS.white,
    fontSize: 11.5,
    fontFamily: FONT.semibold,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: "hidden",
  },
  mapBottomBar: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
  },
  resolvedRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 14, minHeight: 20 },
  resolvedText: { flex: 1, color: COLORS.navy, fontSize: 13, fontFamily: FONT.semibold },
  confirmButton: { backgroundColor: COLORS.amber, borderRadius: 14, paddingVertical: 15, alignItems: "center" },
  confirmButtonDisabled: { opacity: 0.5 },
  confirmButtonText: { color: COLORS.white, fontSize: 14, fontFamily: FONT.bold },
});
