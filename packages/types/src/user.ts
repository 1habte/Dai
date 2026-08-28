export type UserRole = "customer" | "runner" | "admin" | "dispatcher";

export interface User {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  role: UserRole;
  walletBalanceEtb: number;
  createdAt: string;
}

export interface Runner extends User {
  role: "runner";
  isOnline: boolean;
  rating: number;
  floatBalanceEtb: number;
  currentLat?: number;
  currentLng?: number;
  vehicleType: "motorbike" | "bicycle" | "on_foot" | "car";
}
