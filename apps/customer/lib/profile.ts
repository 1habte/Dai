import { apiUpload } from "./api";

// React Native's fetch reads the file straight off disk from this
// {uri, name, type} descriptor when appended to FormData — no need to read
// it into memory first the way a web File object would require.
export async function uploadProfilePhoto(uri: string, name: string, mimeType: string) {
  const form = new FormData();
  form.append("file", { uri, name, type: mimeType } as unknown as Blob);
  return apiUpload<{ photoUrl: string }>("/auth/me/photo", form);
}
