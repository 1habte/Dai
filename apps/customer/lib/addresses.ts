import { apiDelete, apiGet, apiPatch, apiPost } from "./api";

export interface SavedAddress {
  id: string;
  label: string;
  fullLabel: string;
  lat: number;
  lng: number;
  isPrimary: boolean;
  createdAt: string;
}

export interface SaveAddressInput {
  label: string;
  fullLabel: string;
  lat: number;
  lng: number;
}

export function listAddresses() {
  return apiGet<SavedAddress[]>("/addresses");
}

export function createAddress(input: SaveAddressInput) {
  return apiPost<SavedAddress>("/addresses", input);
}

export function updateAddress(id: string, input: SaveAddressInput) {
  return apiPatch<SavedAddress>(`/addresses/${id}`, input);
}

export async function deleteAddress(id: string) {
  await apiDelete(`/addresses/${id}`);
}

export function setPrimaryAddress(id: string) {
  return apiPatch<SavedAddress>(`/addresses/${id}/primary`, {});
}
