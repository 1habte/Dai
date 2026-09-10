import { apiGet, apiPatch, apiPost } from "./api";

export type VehicleType = "motorbike" | "bicycle" | "on_foot" | "car";
export type ApplicationStatus = "pending" | "approved" | "rejected";

export interface RunnerProfile {
  id: string;
  userId: string;
  isOnline: boolean;
  rating: number;
  ratingCount: number;
  floatBalanceEtb: string;
  currentLat: number | null;
  currentLng: number | null;
  vehicleType: VehicleType;
  applicationStatus: ApplicationStatus;
}

// null means "never applied" — distinct from a rejected/pending profile,
// which is a real row the caller needs to branch on.
export function getMyRunnerProfile() {
  return apiGet<RunnerProfile | null>("/runners/me");
}

export function applyAsRunner(vehicleType: VehicleType) {
  return apiPost<RunnerProfile>("/runners/apply", { vehicleType });
}

export function updateVehicleType(vehicleType: VehicleType) {
  return apiPatch<RunnerProfile>("/runners/me/vehicle", { vehicleType });
}

export function setOnlineStatus(isOnline: boolean) {
  return apiPatch<RunnerProfile>("/runners/online-status", { isOnline });
}

export function updateMyLocation(lat: number, lng: number) {
  return apiPatch<RunnerProfile>("/runners/location", { lat, lng });
}

export interface RunnerTodayStats {
  earningsEtb: number;
  deliveries: number;
  onlineHours: number;
}

export function getMyTodayStats() {
  return apiGet<RunnerTodayStats>("/runners/me/stats/today");
}
