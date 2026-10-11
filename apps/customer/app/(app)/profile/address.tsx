import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import {
  SavedAddress,
  createAddress,
  deleteAddress,
  listAddresses,
  setPrimaryAddress,
  updateAddress,
} from "../../../lib/addresses";
import { LocationSearchModal, PickedLocation } from "../../../components/LocationSearchModal";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { EmptyState } from "../../../components/EmptyState";
import { LoadingDots } from "../../../components/LoadingDots";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { friendlyErrorMessage } from "../../../lib/errorMessage";
import { useAppFont } from "../../../lib/useAppFont";

const QUICK_LABELS = ["Home", "Work", "Other"];
const QUICK_LABEL_KEY: Record<string, string> = {
  Home: "address.labelHome",
  Work: "address.labelWork",
  Other: "address.labelOther",
};

function iconForLabel(label: string): keyof typeof Ionicons.glyphMap {
  const lower = label.toLowerCase();
  if (lower === "home") return "home-outline";
  if (lower === "work") return "briefcase-outline";
  return "bookmark-outline";
}

export default function AddressBookScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
  const [settingPrimaryId, setSettingPrimaryId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setAddresses(await listAddresses());
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("address.loadErrorFallback")));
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
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("address.saveErrorFallback")));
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

  async function selectPrimary(address: SavedAddress) {
    if (address.isPrimary || settingPrimaryId) return;
    setSettingPrimaryId(address.id);
    try {
      await setPrimaryAddress(address.id);
      setAddresses((prev) => prev.map((a) => ({ ...a, isPrimary: a.id === address.id })));
      router.replace("/");
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("address.primaryErrorFallback")));
    } finally {
      setSettingPrimaryId(null);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={t("address.title")} />

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: 20 + insets.bottom }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
        >
          {error && <Text style={styles.error}>{error}</Text>}

          {addresses.length === 0 ? (
            <EmptyState
              icon="location-outline"
              title={t("address.emptyTitle")}
              subtitle={t("address.emptySubtitle")}
            />
          ) : (
            <>
              <Text style={[styles.hint, { fontFamily: font("regular") }]}>{t("address.hint")}</Text>
              <View style={styles.list}>
                {addresses.map((a) => (
                  <Pressable
                    key={a.id}
                    style={[styles.card, a.isPrimary && styles.cardPrimary]}
                    onPress={() => selectPrimary(a)}
                  >
                    <View style={[styles.iconWrap, a.isPrimary && styles.iconWrapPrimary]}>
                      <Ionicons name={iconForLabel(a.label)} size={18} color={a.isPrimary ? COLORS.white : COLORS.amber} />
                    </View>
                    <View style={styles.cardTextCol}>
                      <View style={styles.cardLabelRow}>
                        <Text style={[styles.cardLabel, { fontFamily: font("bold") }]}>
                          {QUICK_LABEL_KEY[a.label] ? t(QUICK_LABEL_KEY[a.label]) : a.label}
                        </Text>
                        {a.isPrimary && (
                          <Text style={[styles.primaryBadge, { fontFamily: font("extrabold") }]}>
                            {t("address.primaryBadge")}
                          </Text>
                        )}
                      </View>
                      <Text style={styles.cardFullLabel} numberOfLines={2}>
                        {a.fullLabel}
                      </Text>
                    </View>
                    {deletingId === a.id || settingPrimaryId === a.id ? (
                      <LoadingDots size={5} />
                    ) : (
                      <View style={styles.cardActions}>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            openEdit(a);
                          }}
                          hitSlop={8}
                        >
                          <Ionicons name="pencil-outline" size={17} color={COLORS.slate} />
                        </Pressable>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(a.id);
                          }}
                          hitSlop={8}
                        >
                          <Ionicons name="trash-outline" size={17} color={COLORS.muted} />
                        </Pressable>
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <Pressable style={styles.addButton} onPress={openAdd}>
            <Ionicons name="add-circle-outline" size={18} color={COLORS.amber} />
            <Text style={[styles.addButtonText, { fontFamily: font("bold") }]}>{t("address.addAnAddress")}</Text>
          </Pressable>
        </ScrollView>
      )}

      <LocationSearchModal
        visible={pickerVisible}
        prompt={editingId ? t("address.editAddress") : t("address.addAnAddress")}
        initialCenter={pickerInitialCenter}
        onCancel={() => setPickerVisible(false)}
        onConfirm={onLocationPicked}
      />

      <Modal visible={pendingLocation != null} transparent animationType="fade" statusBarTranslucent>
        <KeyboardAvoidingView style={styles.labelBackdrop} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={styles.labelCard}>
            <Text style={[styles.labelTitle, { fontFamily: font("extrabold") }]}>{t("address.nameThisAddress")}</Text>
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
                  <Text
                    style={[
                      styles.chipText,
                      { fontFamily: font("bold") },
                      labelChoice === l && styles.chipTextActive,
                    ]}
                  >
                    {t(QUICK_LABEL_KEY[l])}
                  </Text>
                </Pressable>
              ))}
            </View>

            {labelChoice === "Other" && (
              <TextInput
                style={styles.customInput}
                placeholder={t("address.customLabelPlaceholder")}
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
                  <Text style={[styles.labelCancelText, { fontFamily: font("bold") }]}>{t("common.cancel")}</Text>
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
                  <Text style={[styles.labelSaveText, { fontFamily: font("bold") }]}>{t("address.save")}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <ConfirmModal
        visible={confirmDeleteId != null}
        icon="trash-outline"
        title={t("address.removeTitle")}
        message={t("address.removeMessage")}
        confirmLabel={t("address.removeConfirmLabel")}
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
  hint: { color: COLORS.slate, fontSize: 12, marginBottom: 12 },
  list: { gap: 12, marginBottom: 16 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "transparent",
    ...SHADOW.card,
  },
  cardPrimary: { borderColor: COLORS.amber },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  iconWrapPrimary: { backgroundColor: COLORS.amber },
  cardTextCol: { flex: 1 },
  cardLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  cardLabel: { color: COLORS.navy, fontSize: 13.5, fontFamily: FONT.bold },
  primaryBadge: {
    color: COLORS.amber,
    fontSize: 9.5,
    fontFamily: FONT.extrabold,
    letterSpacing: 0.5,
  },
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
    backgroundColor: "rgba(24,24,24,0.55)",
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
