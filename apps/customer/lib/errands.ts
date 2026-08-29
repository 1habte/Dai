import type { ErrandType } from "@runnr/types";
import { apiGet, apiPatch, apiPost } from "./api";

export type { ErrandType };

export const ERRAND_TYPES: { value: ErrandType; label: string }[] = [
  { value: "custom_procurement", label: "Find & Buy" },
  { value: "forgotten_essentials", label: "Forgotten Item" },
  { value: "parcel_transport", label: "Parcel" },
  { value: "document_service", label: "Print / Copy" },
  { value: "queue_holding", label: "Queue Holding" },
  { value: "service_dropoff", label: "Service Drop-off" },
  { value: "multi_stop", label: "Multi-Stop" },
];

// Matches the backend's CreateErrandDto exactly — apps/backend/src/errands/dto/create-errand.dto.ts.
// Not the same shape as @runnr/types' ErrandStop (that one has drifted, see Phase 5 of the plan).
export interface CreateErrandInput {
  type: ErrandType;
  inputs: { kind: "text" | "voice_note" | "photo" | "pdf"; content: string }[];
  stops: {
    order: number;
    type: "pickup" | "dropoff" | "service_location";
    lat: number;
    lng: number;
    label?: string;
  }[];
  maxBudgetEtb?: number;
}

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

export interface ErrandSummary {
  id: string;
  type: ErrandType;
  status: ErrandStatus;
  maxBudgetEtb: number | null;
  baseSourcingFeeEtb: number;
  distanceFeeEtb: number;
  createdAt: string;
}

export interface ErrandDetail extends ErrandSummary {
  stops: {
    id: string;
    order: number;
    type: "pickup" | "dropoff" | "service_location";
    lat: number;
    lng: number;
    label: string | null;
    handoffCode: string | null;
    completedAt: string | null;
  }[];
  inputs: { id: string; kind: string; content: string }[];
  receipt: { photoUrl: string; declaredAmountEtb: number; approvedByCustomer: boolean } | null;
}

export function createErrand(input: CreateErrandInput) {
  return apiPost<ErrandDetail>("/errands", input);
}

export function listMyErrands() {
  return apiGet<ErrandSummary[]>("/errands");
}

export function getErrand(id: string) {
  return apiGet<ErrandDetail>(`/errands/${id}`);
}

export function updateErrandStatus(id: string, status: ErrandStatus) {
  return apiPatch<ErrandDetail>(`/errands/${id}/status`, { status });
}
