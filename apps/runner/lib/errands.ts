import { apiGet, apiPatch, apiUpload } from "./api";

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
  // Name only — no phone before the job is actually accepted.
  customer: { fullName: string | null };
  inputs: ErrandInput[];
  stops: ErrandStop[];
  // Only ever set once a delivered job's customer actually rates it — present
  // here (not just on ActiveErrand) so the Jobs history list can show it per
  // card instead of only inside that job's own detail screen.
  customerRating?: number | null;
}

export interface ChatMessageRecord {
  id: string;
  senderRole: "customer" | "runner";
  text: string | null;
  attachmentUrl: string | null;
  attachmentType: "image" | "voice" | null;
  durationMs: number | null;
  sentAt: string;
  readAt: string | null;
}

export interface ReceiptRecord {
  photoUrl: string;
  declaredAmountEtb: string;
  approvedByCustomer: boolean;
  chargeStatus: "pending" | "held" | "released" | "refunded" | "partially_refunded" | "failed" | null;
}

export interface ActiveErrand extends AvailableErrand {
  customer: { fullName: string | null; phone: string; photoUrl: string | null };
  chatMessages: ChatMessageRecord[];
  receipt?: ReceiptRecord | null;
}

export function listAvailableErrands() {
  return apiGet<AvailableErrand[]>("/errands/available");
}

export function getMyActiveErrand() {
  return apiGet<ActiveErrand | null>("/errands/mine/active");
}

// Every non-active errand this runner has ever been assigned — the Jobs
// screen's history list, newest first.
export function listMyJobHistory() {
  return apiGet<AvailableErrand[]>("/errands/mine/history");
}

export function getErrand(id: string) {
  return apiGet<ActiveErrand>(`/errands/${id}`);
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

export function markStopComplete(id: string, stopId: string) {
  return apiPatch<ActiveErrand>(`/errands/${id}/stops/${stopId}/complete`, {});
}

// Tells the customer their envoy has physically arrived at a drop-off —
// distinct from markStopComplete, since a drop-off's actual completion
// still needs the handoff code verified separately.
export function markArrived(id: string, stopId: string) {
  return apiPatch<ActiveErrand>(`/errands/${id}/stops/${stopId}/arrived`, {});
}

export async function uploadChatMedia(errandId: string, uri: string, mimeType: string) {
  return apiUpload<{ url: string }>(`/errands/${errandId}/chat/upload`, uri, mimeType);
}

// amount goes in the query string, not the multipart body — apiUpload's
// File.upload() only sends the one file field (see its own comment on why),
// so there's nowhere else to put it.
export async function submitReceipt(errandId: string, uri: string, mimeType: string, declaredAmountEtb: number) {
  return apiUpload<ActiveErrand>(
    `/errands/${errandId}/receipt?amount=${encodeURIComponent(declaredAmountEtb)}`,
    uri,
    mimeType,
  );
}

// NOT the same grouping as the backend's TYPE_TO_PILLAR (that's a pricing
// tier — forgotten_essentials is priced like a Find job, but there's
// nothing to actually source: the item already exists and is just being
// picked up and delivered, same shape as a parcel. Only these two ever
// involve the runner actually buying something before heading back.
const FIND_TYPES: ErrandType[] = ["custom_procurement", "business_order"];
export function isFindPillar(type: ErrandType): boolean {
  return FIND_TYPES.includes(type);
}

// Only custom_procurement has a price that's unknown until the runner is
// actually standing in front of the item — business_order already knows
// its cost from the catalog at creation, so it skips the submit-price/
// approval step and goes straight from sourcing to heading back.
const RECEIPT_REQUIRED_TYPES: ErrandType[] = ["custom_procurement"];
export function requiresReceiptApproval(type: ErrandType): boolean {
  return RECEIPT_REQUIRED_TYPES.includes(type);
}
