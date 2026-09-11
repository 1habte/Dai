import { apiUpload } from "./api";

export async function uploadProfilePhoto(uri: string, mimeType: string) {
  return apiUpload<{ photoUrl: string }>("/auth/me/photo", uri, mimeType);
}
