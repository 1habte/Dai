import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { BottomNav } from "../../../components/BottomNav";
import { TabHeader } from "../../../components/TabHeader";
import { ConfirmModal } from "../../../components/ConfirmModal";
import { LoadingDots } from "../../../components/LoadingDots";
import { useSession } from "../../../context/session";
import { uploadProfilePhoto } from "../../../lib/profile";
import { friendlyErrorMessage } from "../../../lib/errorMessage";

const BUSINESS_APP_URL = process.env.EXPO_PUBLIC_BUSINESS_APP_URL ?? "http://localhost:3002";

function MenuItem({
  icon,
  label,
  onPress,
  isLast,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  isLast?: boolean;
}) {
  return (
    <Pressable style={[styles.menuItem, isLast && styles.menuItemLast]} onPress={onPress}>
      <View style={styles.menuIconWrap}>
        <Ionicons name={icon} size={18} color={COLORS.navy} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color="#C7CDD3" />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { profile, refreshProfile, signOut } = useSession();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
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
      await uploadProfilePhoto(asset.uri, asset.fileName ?? `photo-${Date.now()}.jpg`, asset.mimeType ?? "image/jpeg");
      await refreshProfile();
    } catch (err) {
      setPhotoError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not upload your photo"));
    } finally {
      setUploadingPhoto(false);
    }
  }

  return (
    <View style={styles.container}>
      <TabHeader title="Profile" />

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
          <MenuItem icon="wallet-outline" label="Wallet" onPress={() => router.push("/wallet")} />
          <MenuItem
            icon="location-outline"
            label="Address"
            onPress={() => router.push("/profile/address")}
          />
          <MenuItem
            icon="notifications-outline"
            label="Notifications"
            onPress={() => router.push("/profile/notifications")}
          />
          <MenuItem
            icon="settings-outline"
            label="Account Settings"
            onPress={() => router.push("/profile/account-settings")}
          />
          <MenuItem
            icon="storefront-outline"
            label="Register your business"
            onPress={() => Linking.openURL(BUSINESS_APP_URL)}
          />
          {/* No functionality yet — meant to eventually open the Dai Pro
              listing on Google Play once it's actually published there. */}
          <MenuItem icon="bicycle-outline" label="Earn as Runner" onPress={() => {}} />
          <MenuItem
            icon="help-buoy-outline"
            label="Support"
            onPress={() => router.push("/profile/support")}
            isLast
          />
        </View>

        <Pressable style={styles.signOutButton} onPress={() => setConfirmingSignOut(true)}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.red} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>

      <BottomNav active="profile" />

      <ConfirmModal
        visible={confirmingSignOut}
        icon="log-out-outline"
        title="Sign out"
        message="Are you sure you want to sign out?"
        confirmLabel="Sign Out"
        danger
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
        onCancel={() => setConfirmingSignOut(false)}
      />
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
  menu: {
    width: "100%",
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    marginBottom: 24,
    overflow: "hidden",
    ...SHADOW.card,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  menuItemLast: { borderBottomWidth: 0 },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm - 2,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { flex: 1, color: COLORS.navy, fontSize: 14, fontFamily: FONT.semibold },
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
