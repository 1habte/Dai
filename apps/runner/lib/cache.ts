import AsyncStorage from "@react-native-async-storage/async-storage";

// A thin local cache for list screens (Jobs: active/available/history) so
// revisiting them shows the last-known data instantly instead of a blank
// spinner every time — the screen still refetches in the background to stay
// current, this just removes the wait. Best-effort throughout: a cache miss
// or write failure just means falling back to the normal network-first
// behavior, never a hard error.
const PREFIX = "dai_cache_";

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, value: T): void {
  AsyncStorage.setItem(PREFIX + key, JSON.stringify(value)).catch(() => {
    // Best-effort — e.g. storage full. The screen already has the value in
    // state; only the next cold mount loses the cache.
  });
}
