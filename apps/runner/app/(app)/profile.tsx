import { COLORS, FONT, RADIUS, SHADOW } from "../../lib/theme";
import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { useSession } from "../../context/session";
import { useLanguage } from "../../context/language";
import { useRunnerProfile } from "../../context/runnerProfile";
import { ConfirmModal } from "../../components/ConfirmModal";
import { LanguagePickerModal } from "../../components/LanguagePickerModal";
import { LoadingDots } from "../../components/LoadingDots";
import { updateVehicleType, type VehicleType } from "../../lib/runners";
import { uploadProfilePhoto } from "../../lib/profile";
import { friendlyErrorMessage } from "../../lib/errorMessage";
import { useAppFont } from "../../lib/useAppFont";

const VEHICLE_LABEL_KEYS: Record<VehicleType, string> = {
  motorbike: "profile.motorbike",
  bicycle: "profile.bicycle",
  on_foot: "profile.onFoot",
  car: "profile.car",
};

const VEHICLE_ICONS: Record<VehicleType, keyof typeof Ionicons.glyphMap> = {
  motorbike: "car-sport-outline",
  bicycle: "bicycle-outline",
  on_foot: "walk-outline",
  car: "car-outline",
};

// "On Foot" stays a valid VehicleType (existing runners who picked it before
// still render correctly via the maps above) but is no longer offered as a
// new choice here.
const VEHICLES: VehicleType[] = ["motorbike", "bicycle", "car"];

export default function RunnerProfileScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile, signOut } = useSession();
  const { language } = useLanguage();
  const { runner, refresh } = useRunnerProfile();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(false);
  const [confirmingVehicle, setConfirmingVehicle] = useState<VehicleType | null>(null);
  const [savingVehicle, setSavingVehicle] = useState<VehicleType | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function changePhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setPhotoError("Allow photo access in Settings to change your picture.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      await uploadProfilePhoto(asset.uri, asset.mimeType ?? "image/jpeg");
      await refreshProfile();
    } catch (err) {
      setPhotoError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not upload your photo"));
    } finally {
      setUploadingPhoto(false);
    }
  }

  // Tapping a card only stages the change — chooseVehicle (below) is what
  // actually saves it, gated behind the confirm dialog.
  function requestVehicleChange(vehicleType: VehicleType) {
    if (runner?.vehicleType === vehicleType) {
      setEditingVehicle(false);
      return;
    }
    setConfirmingVehicle(vehicleType);
  }

  async function chooseVehicle(vehicleType: VehicleType) {
    setSavingVehicle(vehicleType);
    setVehicleError(null);
    try {
      await updateVehicleType(vehicleType);
      await refresh();
      setEditingVehicle(false);
    } catch (err) {
      setVehicleError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not update your vehicle"));
    } finally {
      setSavingVehicle(null);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.banner, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={COLORS.white} />
        </Pressable>
        <View style={styles.titleLockup}>
          <Image source={require("../../assets/dai_wordmark_white.png")} style={styles.titleMark} resizeMode="contain" />
          <Text style={styles.title}>{t("profile.headerTitle")}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.body, { paddingBottom: 32 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles.avatarWrap} onPress={changePhoto} disabled={uploadingPhoto}>
          {profile?.photoUrl ? (
            <Image source={{ uri: profile.photoUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{profile?.fullName?.[0]?.toUpperCase() ?? "?"}</Text>
            </View>
          )}
          <View style={styles.avatarEditBadge}>
            {uploadingPhoto ? (
              <LoadingDots size={4} colors={[COLORS.white, COLORS.white, COLORS.white]} />
            ) : (
              <Ionicons name="camera" size={13} color={COLORS.white} />
            )}
          </View>
        </Pressable>
        {photoError && <Text style={styles.photoErrorText}>{photoError}</Text>}
        <Text style={styles.name}>{profile?.fullName ?? "—"}</Text>
        <Text style={styles.phone}>{profile?.phone}</Text>

        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <View style={styles.statIconWrap}>
              <Ionicons name="star" size={15} color={COLORS.amber} />
            </View>
            <Text style={styles.statValue}>{runner?.rating.toFixed(1) ?? "—"}</Text>
            <Text style={[styles.statLabel, { fontFamily: font("semibold") }]}>{t("profile.rating")}</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.statIconWrap}>
              <Ionicons name="wallet" size={15} color={COLORS.amber} />
            </View>
            <Text style={styles.statValue}>{runner ? Number(runner.floatBalanceEtb).toLocaleString() : "—"} ETB</Text>
            <Text style={[styles.statLabel, { fontFamily: font("semibold") }]}>{t("profile.floatBalance")}</Text>
          </View>
        </View>

        <View style={styles.menu}>
          <Pressable
            style={styles.menuItem}
            onPress={() => router.push("/jobs")}
          >
            <View style={styles.menuIconWrap}>
              <Ionicons name="briefcase-outline" size={18} color={COLORS.amber} />
            </View>
            <Text style={[styles.menuLabel, { fontFamily: font("bold") }]}>{t("profile.jobs")}</Text>
            <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => router.push("/earnings" as never)}
          >
            <View style={styles.menuIconWrap}>
              <Ionicons name="cash-outline" size={18} color={COLORS.amber} />
            </View>
            <Text style={[styles.menuLabel, { fontFamily: font("bold") }]}>{t("profile.earnings")}</Text>
            <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => setEditingVehicle(true)}
          >
            <View style={styles.menuIconWrap}>
              <Ionicons
                name={runner ? VEHICLE_ICONS[runner.vehicleType] : "car-outline"}
                size={18}
                color={COLORS.amber}
              />
            </View>
            <Text style={[styles.menuLabel, { fontFamily: font("bold") }]}>{t("profile.vehicle")}</Text>
            <Text style={[styles.menuValue, { fontFamily: font("semibold") }]}>
              {runner ? t(VEHICLE_LABEL_KEYS[runner.vehicleType]) : "—"}
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => router.push("/account-settings" as never)}
          >
            <View style={styles.menuIconWrap}>
              <Ionicons name="settings-outline" size={18} color={COLORS.amber} />
            </View>
            <Text style={[styles.menuLabel, { fontFamily: font("bold") }]}>{t("profile.accountSettings")}</Text>
            <Ionicons name="chevron-forward" size={16} color="#C7CDD3" />
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => setLanguagePickerVisible(true)}
          >
            <View style={styles.menuIconWrap}>
              <Ionicons name="language-outline" size={18} color={COLORS.amber} />
            </View>
            <Text style={[styles.menuLabel, { fontFamily: font("bold") }]}>{t("profile.language")}</Text>
            <Text
              style={[
                styles.menuValue,
                { fontFamily: language === "en" ? "NotoSansEthiopic_600SemiBold" : font("semibold") },
              ]}
            >
              {language === "en" ? "አማርኛ" : "English"}
            </Text>
          </Pressable>
        </View>

        <Pressable style={styles.signOutButton} onPress={() => setConfirmingSignOut(true)}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.red} />
          <Text style={[styles.signOutText, { fontFamily: font("bold") }]}>{t("profile.signOut")}</Text>
        </Pressable>
      </ScrollView>

      <ConfirmModal
        visible={confirmingSignOut}
        icon="log-out-outline"
        title={t("profile.signOutConfirmTitle")}
        message={t("profile.signOutConfirmMessage")}
        confirmLabel={t("profile.signOut")}
        danger
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
        onCancel={() => setConfirmingSignOut(false)}
      />

      <LanguagePickerModal visible={languagePickerVisible} onClose={() => setLanguagePickerVisible(false)} />

      <Modal visible={editingVehicle} transparent animationType="fade" onRequestClose={() => setEditingVehicle(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEditingVehicle(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.modalTitle, { fontFamily: font("extrabold") }]}>{t("profile.whatDoYouRide")}</Text>
            <View style={styles.vehicleGrid}>
              {VEHICLES.map((v) => {
                const isCurrent = runner?.vehicleType === v;
                const isSaving = savingVehicle === v;
                return (
                  <Pressable
                    key={v}
                    style={[styles.vehicleCard, isCurrent && styles.vehicleCardActive]}
                    onPress={() => requestVehicleChange(v)}
                    disabled={savingVehicle !== null}
                  >
                    {isSaving ? (
                      <LoadingDots colors={[COLORS.navy, COLORS.navy, COLORS.navy]} />
                    ) : (
                      <>
                        <Ionicons name={VEHICLE_ICONS[v]} size={26} color={isCurrent ? COLORS.amber : COLORS.slate} />
                        <Text
                          style={[
                            styles.vehicleLabel,
                            isCurrent && styles.vehicleLabelActive,
                            { fontFamily: font(isCurrent ? "bold" : "semibold") },
                          ]}
                        >
                          {t(VEHICLE_LABEL_KEYS[v])}
                        </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}
            </View>
            {vehicleError && <Text style={styles.modalError}>{vehicleError}</Text>}
            <Pressable style={styles.modalCancel} onPress={() => setEditingVehicle(false)}>
              <Text style={[styles.modalCancelText, { fontFamily: font("semibold") }]}>{t("common.cancel")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmModal
        visible={confirmingVehicle != null}
        icon={confirmingVehicle ? VEHICLE_ICONS[confirmingVehicle] : undefined}
        title={t("profile.changeVehicleConfirmTitle")}
        message={
          confirmingVehicle
            ? t("profile.changeVehicleConfirmMessage", { vehicle: t(VEHICLE_LABEL_KEYS[confirmingVehicle]) })
            : ""
        }
        confirmLabel={t("common.confirm")}
        onConfirm={() => {
          if (confirmingVehicle) chooseVehicle(confirmingVehicle);
          setConfirmingVehicle(null);
        }}
        onCancel={() => setConfirmingVehicle(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  banner: {
    backgroundColor: COLORS.amber,
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 56,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  backButton: { marginBottom: 12 },
  titleLockup: { flexDirection: "row", alignItems: "flex-end", gap: 5 },
  titleMark: { width: 78, height: 40 },
  title: { color: COLORS.white, fontSize: 20, fontFamily: FONT.extrabold, marginBottom: 3 },
  scrollArea: { flex: 1 },
  body: { paddingHorizontal: 20, alignItems: "center", paddingBottom: 32 },
  avatarWrap: { marginTop: 20, marginBottom: 12 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: COLORS.bg,
  },
  avatarImage: { width: 88, height: 88, borderRadius: 44, borderWidth: 4, borderColor: COLORS.bg },
  avatarText: { color: COLORS.white, fontSize: 32, fontFamily: FONT.extrabold },
  avatarEditBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.bg,
  },
  photoErrorText: { color: COLORS.red, fontSize: 12, textAlign: "center", marginBottom: 10 },
  name: { color: COLORS.navy, fontSize: 18, fontFamily: FONT.bold },
  phone: { color: COLORS.slate, fontSize: 13, marginTop: 2, marginBottom: 20 },
  statRow: { flexDirection: "row", gap: 12, width: "100%", marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.cream,
    borderRadius: RADIUS.lg,
    padding: 16,
    alignItems: "center",
    ...SHADOW.heavy,
  },
  statIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  statValue: { color: COLORS.navy, fontSize: 18, fontFamily: FONT.extrabold },
  statLabel: { color: COLORS.slate, fontSize: 11, fontFamily: FONT.semibold, marginTop: 4 },
  menu: { width: "100%", gap: 10, marginBottom: 24 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.cream,
    borderRadius: RADIUS.lg,
    paddingVertical: 15,
    paddingHorizontal: 16,
    ...SHADOW.card,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { flex: 1, color: COLORS.navy, fontSize: 14.5, fontFamily: FONT.bold },
  menuValue: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    borderWidth: 1.5,
    borderColor: "#F3D3D3",
    borderRadius: RADIUS.pill,
    paddingVertical: 14,
  },
  signOutText: { color: COLORS.red, fontSize: 14, fontFamily: FONT.bold },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24,24,24,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.cream,
    borderRadius: 22,
    padding: 22,
  },
  modalTitle: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.extrabold, marginBottom: 16 },
  vehicleGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 6 },
  vehicleCard: {
    width: "47%",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingVertical: 18,
  },
  vehicleCardActive: { borderColor: COLORS.amber, backgroundColor: COLORS.amberSoft },
  vehicleLabel: { color: COLORS.slate, fontSize: 13, fontFamily: FONT.semibold },
  vehicleLabelActive: { color: COLORS.navy, fontFamily: FONT.bold },
  modalError: { color: COLORS.red, fontSize: 12.5, textAlign: "center", marginTop: 10 },
  modalCancel: { alignItems: "center", marginTop: 16 },
  modalCancelText: { color: COLORS.muted, fontSize: 13.5, fontFamily: FONT.semibold },
});
