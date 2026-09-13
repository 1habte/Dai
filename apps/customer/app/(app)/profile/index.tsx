import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { BottomNav } from "../../../components/BottomNav";
import { TabHeader } from "../../../components/TabHeader";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { LoadingDots } from "../../../components/LoadingDots";
import { useSession } from "../../../context/session";
import { useLanguage } from "../../../context/language";
import { uploadProfilePhoto } from "../../../lib/profile";
import { friendlyErrorMessage } from "../../../lib/errorMessage";
import { useAppFont } from "../../../lib/useAppFont";
import { LanguagePickerModal } from "../../../components/LanguagePickerModal";

const BUSINESS_APP_URL = process.env.EXPO_PUBLIC_BUSINESS_APP_URL ?? "http://localhost:3002";

function MenuItem({
  icon,
  label,
  value,
  valueFontFamily,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  valueFontFamily?: string;
  onPress: () => void;
}) {
  const font = useAppFont();
  return (
    <Pressable style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuIconWrap}>
        <Ionicons name={icon} size={18} color={COLORS.amber} />
      </View>
      <Text style={[styles.menuLabel, { fontFamily: font("bold") }]}>{label}</Text>
      {value && (
        <Text style={[styles.menuValue, { fontFamily: valueFontFamily ?? font("semibold") }]}>{value}</Text>
      )}
      <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const { profile, refreshProfile, signOut } = useSession();
  const { language } = useLanguage();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);

  async function changePhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setPhotoError(t("profileMenu.photoPermissionError"));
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
      setPhotoError(friendlyErrorMessage(err instanceof Error ? err.message : t("profileMenu.photoUploadError")));
    } finally {
      setUploadingPhoto(false);
    }
  }

  return (
    <View style={styles.container}>
      <TabHeader title={t("profileMenu.title")} />

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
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

        <View style={styles.menu}>
          <MenuItem icon="wallet-outline" label={t("profileMenu.wallet")} onPress={() => router.push("/wallet")} />
          <MenuItem
            icon="location-outline"
            label={t("profileMenu.address")}
            onPress={() => router.push("/profile/address")}
          />
          <MenuItem
            icon="notifications-outline"
            label={t("profileMenu.notifications")}
            onPress={() => router.push("/profile/notifications")}
          />
          <MenuItem
            icon="settings-outline"
            label={t("profileMenu.accountSettings")}
            onPress={() => router.push("/profile/account-settings")}
          />
          <MenuItem
            icon="storefront-outline"
            label={t("profileMenu.registerBusiness")}
            onPress={() => Linking.openURL(BUSINESS_APP_URL)}
          />
          {/* No functionality yet — meant to eventually open the Dai Pro
              listing on Google Play once it's actually published there. */}
          <MenuItem icon="bicycle-outline" label={t("profileMenu.earnAsRunner")} onPress={() => {}} />
          <MenuItem
            icon="help-buoy-outline"
            label={t("profileMenu.support")}
            onPress={() => router.push("/profile/support")}
          />
          <MenuItem
            icon="language-outline"
            label={t("language.title")}
            value={language === "en" ? "English" : "አማርኛ"}
            valueFontFamily={language === "am" ? "NotoSansEthiopic_600SemiBold" : undefined}
            onPress={() => setLanguagePickerVisible(true)}
          />
        </View>

        <Pressable style={styles.signOutButton} onPress={() => setConfirmingSignOut(true)}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.red} />
          <Text style={[styles.signOutText, { fontFamily: font("bold") }]}>{t("profileMenu.signOut")}</Text>
        </Pressable>
      </ScrollView>

      <BottomNav active="profile" />

      <ConfirmModal
        visible={confirmingSignOut}
        icon="log-out-outline"
        title={t("profileMenu.signOutConfirmTitle")}
        message={t("profileMenu.signOutConfirmMessage")}
        confirmLabel={t("profileMenu.signOut")}
        danger
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
        onCancel={() => setConfirmingSignOut(false)}
      />

      <LanguagePickerModal visible={languagePickerVisible} onClose={() => setLanguagePickerVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scrollArea: { flex: 1 },
  body: { alignItems: "center", paddingTop: 32, paddingHorizontal: 20, paddingBottom: 32 },
  avatarWrap: { marginBottom: 14 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: { width: 72, height: 72, borderRadius: 36 },
  avatarText: { color: COLORS.amber, fontSize: 28, fontFamily: FONT.extrabold },
  avatarEditBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.bg,
  },
  photoErrorText: { color: COLORS.red, fontSize: 12, textAlign: "center", marginBottom: 10 },
  name: { color: COLORS.navy, fontSize: 17, fontFamily: FONT.bold },
  phone: { color: COLORS.slate, fontSize: 13, marginTop: 2, marginBottom: 24, fontFamily: FONT.regular },
  menu: { width: "100%", gap: 10, marginBottom: 24 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: COLORS.white,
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
  menuValue: { color: COLORS.slate, fontSize: 13, marginRight: 4 },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1.5,
    borderColor: "#F3D3D3",
    borderRadius: RADIUS.pill,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  signOutText: { color: COLORS.red, fontSize: 13, fontFamily: FONT.bold },
});
