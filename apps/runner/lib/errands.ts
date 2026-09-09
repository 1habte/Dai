import { apiGet, apiPatch } from "./api";

// Mirrors apps/customer/lib/errands.ts's hand-declared enums (matching the
// real Prisma schema rather than the drifted @runnr/types package — see
// that file's own note on why).
export type ErrandType =
  | "custom_procurement"
  | "forgotten_essentials"
  | "parcel_transport"
  | "document_service"
  | "queue_holding"
  | "service_dropoff"
  | "multi_stop"
  | "business_order";

export type ErrandStatus =
  | "requested"
  | "escrow_held"
  | "runner_assigned"
  | "sourcing"
  | "awaiting_customer_approval"
  | "purchased"
  | "en_route"
  | "delivered"
  | "completed"
  | "cancelled"
  | "disputed";

export type StopType = "pickup" | "dropoff" | "service_location";

export interface ErrandInput {
  id: string;
  kind: string;
  content: string;
}

export interface ErrandStop {
  id: string;
  order: number;
  type: StopType;
  lat: number;
  lng: number;
  label: string | null;
  handoffCode: string | null;
  completedAt: string | null;
}

export interface AvailableErrand {
  id: string;
  type: ErrandType;
  status: ErrandStatus;
  maxBudgetEtb: string | null;
  baseSourcingFeeEtb: string;
  distanceFeeEtb: string;
  createdAt: string;
  inputs: ErrandInput[];
  stops: ErrandStop[];
}

export interface ActiveErrand extends AvailableErrand {
  customer: { fullName: string | null; phone: string };
}

export function listAvailableErrands() {
  return apiGet<AvailableErrand[]>("/errands/available");
}

export function getMyActiveErrand() {
  return apiGet<ActiveErrand | null>("/errands/mine/active");
}

export function acceptErrand(id: string) {
  return apiPatch<ActiveErrand>(`/errands/${id}/assign`, {});
}

export function updateErrandStatus(id: string, status: ErrandStatus) {
  return apiPatch<ActiveErrand>(`/errands/${id}/status`, { status });
}

export function verifyHandoff(id: string, stopId: string, code: string) {
  return apiPatch<ActiveErrand>(`/errands/${id}/stops/${stopId}/verify-handoff`, { code });
}
