import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiDelete, apiPost } from "./api";

const TOKEN_STORAGE_KEY = "runnr:push-token";

// Requests permission if needed and registers the resulting Expo push token
// with the backend. Returns the token on success, or null if the device
// can't get one (simulator/emulator) or the user declined permission.
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) return null;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

  await apiPost("/notifications/register", { token });
  await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
  return token;
}

// Uses whatever token was last successfully registered, so the caller
// doesn't need to fetch a fresh one just to tear it down.
export async function unregisterPushNotifications(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token) return;
  await apiDelete(`/notifications/register?token=${encodeURIComponent(token)}`);
  await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
}
