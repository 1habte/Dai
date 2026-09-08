import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import {
  SavedAddress,
  createAddress,
  deleteAddress,
  listAddresses,
  updateAddress,
} from "../../../lib/addresses";
import { LocationSearchModal, PickedLocation } from "../../../components/LocationSearchModal";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { EmptyState } from "../../../components/EmptyState";
import { LoadingDots } from "../../../components/LoadingDots";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { friendlyErrorMessage } from "../../../lib/errorMessage";

const QUICK_LABELS = ["Home", "Work", "Other"];

function iconForLabel(label: string): keyof typeof Ionicons.glyphMap {
  const lower = label.toLowerCase();
  if (lower === "home") return "home-outline";
  if (lower === "work") return "briefcase-outline";
  return "bookmark-outline";
}

export default function AddressBookScreen() {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pickerInitialCenter, setPickerInitialCenter] = useState<PickedLocation | null>(null);

  const [pendingLocation, setPendingLocation] = useState<PickedLocation | null>(null);
  const [labelChoice, setLabelChoice] = useState("Home");
  const [customLabel, setCustomLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setAddresses(await listAddresses());
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not load your addresses"));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function openAdd() {
    setEditingId(null);
    setPickerInitialCenter(null);
    setPickerVisible(true);
  }

  function openEdit(address: SavedAddress) {
    setEditingId(address.id);
    setPickerInitialCenter({ lat: address.lat, lng: address.lng, label: address.fullLabel });
    setPickerVisible(true);
  }

  function onLocationPicked(result: PickedLocation) {
    setPickerVisible(false);
    const existing = editingId ? addresses.find((a) => a.id === editingId) : null;
    setLabelChoice(existing && !QUICK_LABELS.includes(existing.label) ? "Other" : (existing?.label ?? "Home"));
    setCustomLabel(existing && !QUICK_LABELS.includes(existing.label) ? existing.label : "");
    setPendingLocation(result);
  }

  async function saveAddress() {
    if (!pendingLocation) return;
    const label = labelChoice === "Other" ? customLabel.trim() : labelChoice;
    if (!label) return;
    setSaving(true);
    try {
      const input = { label, fullLabel: pendingLocation.label, lat: pendingLocation.lat, lng: pendingLocation.lng };
      if (editingId) {
        const updated = await updateAddress(editingId, input);
        setAddresses((prev) => prev.map((a) => (a.id === editingId ? updated : a)));
      } else {
        const created = await createAddress(input);
        setAddresses((prev) => [...prev, created]);
      }
      setPendingLocation(null);
      setEditingId(null);
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not save this address"));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    setDeletingId(id);
    try {
      await deleteAddress(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    } catch {
      // Leave it in place — the user can just try again.
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Saved Addresses" />

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {error && <Text style={styles.error}>{error}</Text>}

          {addresses.length === 0 ? (
            <EmptyState
              icon="location-outline"
              title="No saved addresses"
              subtitle="Add your home, work, or any place you send errands to often."
            />
          ) : (
            <View style={styles.list}>
              {addresses.map((a) => (
                <View key={a.id} style={styles.card}>
                  <View style={styles.iconWrap}>
                    <Ionicons name={iconForLabel(a.label)} size={18} color={COLORS.amber} />
                  </View>
                  <View style={styles.cardTextCol}>
                    <Text style={styles.cardLabel}>{a.label}</Text>
                    <Text style={styles.cardFullLabel} numberOfLines={2}>
                      {a.fullLabel}
                    </Text>
                  </View>
                  {deletingId === a.id ? (
                    <LoadingDots size={5} />
                  ) : (
                    <View style={styles.cardActions}>
                      <Pressable onPress={() => openEdit(a)} hitSlop={8}>
                        <Ionicons name="pencil-outline" size={17} color={COLORS.slate} />
                      </Pressable>
                      <Pressable onPress={() => setConfirmDeleteId(a.id)} hitSlop={8}>
                        <Ionicons name="trash-outline" size={17} color={COLORS.muted} />
                      </Pressable>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}

          <Pressable style={styles.addButton} onPress={openAdd}>
            <Ionicons name="add-circle-outline" size={18} color={COLORS.amber} />
            <Text style={styles.addButtonText}>Add an address</Text>
          </Pressable>
        </ScrollView>
      )}

      <LocationSearchModal
        visible={pickerVisible}
        prompt={editingId ? "Edit address" : "Add an address"}
        initialCenter={pickerInitialCenter}
        onCancel={() => setPickerVisible(false)}
        onConfirm={onLocationPicked}
      />

      <Modal visible={pendingLocation != null} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.labelBackdrop}>
          <View style={styles.labelCard}>
            <Text style={styles.labelTitle}>Name this address</Text>
            <Text style={styles.labelSubtitle} numberOfLines={2}>
              {pendingLocation?.label}
            </Text>

            <View style={styles.chipRow}>
              {QUICK_LABELS.map((l) => (
                <Pressable
                  key={l}
                  style={[styles.chip, labelChoice === l && styles.chipActive]}
                  onPress={() => setLabelChoice(l)}
                >
                  <Text style={[styles.chipText, labelChoice === l && styles.chipTextActive]}>{l}</Text>
                </Pressable>
              ))}
            </View>

            {labelChoice === "Other" && (
              <TextInput
                style={styles.customInput}
                placeholder="e.g. Gym, Mom's house"
                placeholderTextColor="#9AA6B2"
                value={customLabel}
                onChangeText={setCustomLabel}
                autoFocus
              />
            )}

            <View style={styles.labelButtonRow}>
              {!saving && (
                <Pressable
                  style={styles.labelCancelBtn}
                  onPress={() => {
                    setPendingLocation(null);
                    setEditingId(null);
                  }}
                >
                  <Text style={styles.labelCancelText}>Cancel</Text>
                </Pressable>
              )}
              <Pressable
                style={[
                  styles.labelSaveBtn,
                  labelChoice === "Other" && !customLabel.trim() && styles.labelSaveBtnDisabled,
                ]}
                onPress={saveAddress}
                disabled={saving || (labelChoice === "Other" && !customLabel.trim())}
              >
                {saving ? (
                  <LoadingDots colors={[COLORS.navy, COLORS.white, COLORS.navy]} />
                ) : (
                  <Text style={styles.labelSaveText}>Save</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={confirmDeleteId != null}
        icon="trash-outline"
        title="Remove this address?"
        message="You'll need to search for it again next time."
        confirmLabel="Remove"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { padding: 20 },
  error: { color: COLORS.red, fontSize: 13, marginBottom: 12 },
  list: { gap: 12, marginBottom: 16 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    ...SHADOW.card,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  cardTextCol: { flex: 1 },
  cardLabel: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.bold },
  cardFullLabel: { color: COLORS.slate, fontSize: 12, marginTop: 2 },
  cardActions: { flexDirection: "row", gap: 16, flexShrink: 0 },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1.5,
    borderColor: COLORS.amberBorder,
    borderStyle: "dashed",
    borderRadius: 14,
    paddingVertical: 14,
  },
  addButtonText: { color: COLORS.amber, fontSize: 13.5, fontFamily: FONT.bold },
  labelBackdrop: {
    flex: 1,
    backgroundColor: "rgba(3,27,53,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  labelCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 24,
  },
  labelTitle: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold, marginBottom: 4 },
  labelSubtitle: { color: COLORS.slate, fontSize: 12.5, marginBottom: 16 },
  chipRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  chip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { color: COLORS.navy, fontSize: 12.5, fontFamily: FONT.bold },
  chipTextActive: { color: COLORS.white },
  customInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    color: COLORS.navy,
    fontSize: 13.5,
    marginBottom: 14,
  },
  labelButtonRow: { flexDirection: "row", gap: 10 },
  labelCancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  labelCancelText: { color: COLORS.slate, fontSize: 14, fontFamily: FONT.bold },
  labelSaveBtn: {
    flex: 1,
    backgroundColor: COLORS.amber,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  labelSaveBtnDisabled: { opacity: 0.5 },
  labelSaveText: { color: COLORS.white, fontSize: 14, fontFamily: FONT.bold },
});
