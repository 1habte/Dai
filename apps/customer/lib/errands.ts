import type { ImageSourcePropType } from "react-native";
import { API_URL, apiDelete, apiGet, apiPatch, apiPost, apiUpload } from "./api";

// Hand-declared to match the Prisma `ErrandType` enum exactly — @runnr/types'
// version has drifted (see the ErrandStatus note below) and is missing
// `business_order`, so it isn't imported from there.
export type ErrandType =
  | "custom_procurement"
  | "forgotten_essentials"
  | "parcel_transport"
  | "document_service"
  | "queue_holding"
  | "service_dropoff"
  | "multi_stop"
  | "business_order";

export type StopKind = "pickup" | "dropoff" | "service_location";

export interface StopSpec {
  kind: StopKind;
  prompt: string;
  // For "buy it for me" requests where the customer may not care where the
  // runner sources the item ("just get me a pizza") — an unset optional
  // stop is simply left off the request instead of blocking submission.
  optional?: boolean;
}

export interface PillarOption {
  label: string;
  type: ErrandType;
  hint: string;
  // Ordered, required stops this option needs — e.g. Shoe Polishing needs a
  // real pickup and dropoff, while a "buy it for me" option only needs a
  // dropoff since the runner sources the item themselves.
  stops: StopSpec[];
  // Shows a One Way / Round Trip / Multi Stop selector on New Errand instead
  // of the plain "+ Add another stop" control every other option gets —
  // Round Trip appends a third stop that mirrors the pickup automatically;
  // Multi Stop behaves like the plain add-stop control.
  supportsTripTypes?: boolean;
  // Real branded artwork for this option's row on New Errand. Falls back to
  // a plain Ionicons badge when none is supplied.
  image?: ImageSourcePropType;
  // Overrides the fallback badge shown when `image` is absent, for options
  // that need something more specific than the pillar's own icon — a "more
  // options" glyph for an open-ended task, or the two-tone cart for an
  // unlisted shopping request.
  fallback?: "dots" | "cart";
}

// The Home search box used to always land on "find" with no specific
// option, meaning every search — "parcel", "forgotten keys", literally
// anything — opened the same default Unlisted Market Item form regardless
// of what was actually typed. A small keyword table routes the obviously
// distinct request types (sending/forgetting something, queueing,
// printing, shoe repair) to their real pillar+type; anything else
// (groceries, food, medicine, gifts — genuinely "find & buy" requests)
// falls through to the find pillar's default, same as before.
const SEARCH_ROUTES: { pattern: RegExp; pillar: Pillar["key"]; type?: ErrandType }[] = [
  { pattern: /\b(parcel|package|box|ship(ping)?)\b/i, pillar: "send", type: "parcel_transport" },
  { pattern: /\b(forgot|forgotten|left (it|this|that) (at|behind)|my keys?)\b/i, pillar: "send", type: "forgotten_essentials" },
  { pattern: /\b(queue|stand in line|embassy)\b/i, pillar: "do", type: "queue_holding" },
  { pattern: /\b(print|photocopy|copy (this|these|a document))\b/i, pillar: "do", type: "document_service" },
  { pattern: /\b(shoe|shoes|shoe[\s-]?shine|polish)\b/i, pillar: "do", type: "service_dropoff" },
];

export function routeForSearch(query: string): { pillar: Pillar["key"]; type?: ErrandType } {
  const match = SEARCH_ROUTES.find((r) => r.pattern.test(query));
  return match ? { pillar: match.pillar, type: match.type } : { pillar: "find" };
}

export interface Pillar {
  key: "do" | "find" | "send";
  word: string;
  tagline: string;
  icon: "checkmark-done-outline" | "basket-outline" | "cube-outline";
  // Home screen pillar card imagery. Do/Send are real branded photography;
  // Find's source illustration uses off-brand green (kept as-is per explicit
  // instruction) and was cropped to drop its invented "RUNNR Supermarket"
  // sub-brand label, which doesn't exist anywhere else in this app.
  image?: ImageSourcePropType;
  // New Errand's own header banner — usually the same as `image`, but Send
  // uses a plain parcel photo here instead of the Home card's rider/door
  // illustration, since this header is about the item being sent, not the
  // pillar's brand moment.
  bannerImage?: ImageSourcePropType;
  options: PillarOption[];
}

// The three top-level entry points on Home, replacing the old flat grid of
// 8 item categories (Books, Food, Cosmetics, ...) that all funneled into the
// same handful of backend types anyway. Grouped by job type instead, since
// that's what actually determines how each request should be fulfilled and
// (eventually) priced — see the admin Pricing page for what's real today.
export const PILLARS: Pillar[] = [
  {
    key: "do",
    word: "Do",
    tagline: "Queue holding, shoe polishing, document runs",
    icon: "checkmark-done-outline",
    image: require("../assets/pillar_do.jpg"),
    bannerImage: require("../assets/pillar_do.jpg"),
    options: [
      {
        label: "Queue Holding",
        type: "queue_holding",
        hint: "Stand in line at the American embassy",
        stops: [{ kind: "service_location", prompt: "Where should we queue?" }],
        image: require("../assets/queue_line.jpg"),
      },
      {
        label: "Document Copy & Delivery",
        type: "document_service",
        hint: "Print and bind 20 pages, deliver to my office",
        stops: [
          { kind: "pickup", prompt: "Pick up documents from" },
          { kind: "dropoff", prompt: "Deliver copies to" },
        ],
        image: require("../assets/document.jpg"),
      },
      {
        label: "Shoe Polishing",
        type: "service_dropoff",
        hint: "Pick up my black shoes, get them polished",
        stops: [
          { kind: "pickup", prompt: "Pick up shoes from" },
          { kind: "dropoff", prompt: "Deliver back to" },
        ],
        image: require("../assets/shoes.jpg"),
      },
      {
        label: "Other Task",
        type: "multi_stop",
        hint: "Describe the task",
        stops: [{ kind: "service_location", prompt: "Starting location" }],
        fallback: "dots",
      },
    ],
  },
  {
    key: "find",
    word: "Find",
    tagline: "Groceries, medicine, food, or anything you need",
    icon: "basket-outline",
    image: require("../assets/pillar_find.jpg"),
    bannerImage: require("../assets/pillar_find.jpg"),
    options: [
      {
        label: "Unlisted Market Item",
        type: "custom_procurement",
        hint: "Berbere spice mix from Merkato",
        stops: [
          { kind: "pickup", prompt: "Buy from (leave blank if you don't mind where)", optional: true },
          { kind: "dropoff", prompt: "Deliver to" },
        ],
        image: require("../assets/market_place.jpg"),
      },
      {
        label: "Informal Shop or Pharmacy",
        type: "custom_procurement",
        hint: "A specific medicine from a local pharmacy",
        stops: [
          { kind: "pickup", prompt: "Buy from (leave blank if you don't mind where)", optional: true },
          { kind: "dropoff", prompt: "Deliver to" },
        ],
        image: require("../assets/pharmacy.jpg"),
      },
      {
        label: "Buy Gifts & Deliver",
        type: "custom_procurement",
        hint: "A birthday gift for my sister in Bole",
        stops: [
          { kind: "pickup", prompt: "Buy from (leave blank if you don't mind where)", optional: true },
          { kind: "dropoff", prompt: "Deliver to" },
        ],
        image: require("../assets/gift.jpg"),
      },
      {
        label: "Other",
        type: "custom_procurement",
        hint: "Describe what you need",
        stops: [
          { kind: "pickup", prompt: "Buy from (leave blank if you don't mind where)", optional: true },
          { kind: "dropoff", prompt: "Deliver to" },
        ],
        fallback: "cart",
      },
    ],
  },
  {
    key: "send",
    word: "Send",
    tagline: "Parcels and documents delivery",
    icon: "cube-outline",
    image: require("../assets/pillar_send.jpg"),
    bannerImage: require("../assets/package.png"),
    options: [
      {
        label: "Send a Parcel",
        type: "parcel_transport",
        hint: "Deliver keys to my friend in Bole",
        stops: [
          { kind: "pickup", prompt: "Pick up from" },
          { kind: "dropoff", prompt: "Deliver to" },
        ],
        supportsTripTypes: true,
        image: require("../assets/package.png"),
      },
      {
        label: "Forgotten Item",
        type: "forgotten_essentials",
        hint: "My keys from home",
        stops: [
          { kind: "pickup", prompt: "Item is at" },
          { kind: "dropoff", prompt: "Deliver to" },
        ],
        supportsTripTypes: true,
        image: require("../assets/keyandid.jpg"),
      },
    ],
  },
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
  // Free text — an itemized price list for multi-item errands, not just a
  // single ceiling number.
  maxBudgetEtb?: string;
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

// An errand still in flight — not yet delivered/completed/cancelled/disputed.
// Shared between Home's active-order takeover panel and BottomNav's Orders
// badge count, so both agree on what counts as "active" without drifting.
export const ACTIVE_ERRAND_STATUSES: ErrandStatus[] = [
  "requested",
  "escrow_held",
  "runner_assigned",
  "sourcing",
  "awaiting_customer_approval",
  "purchased",
  "en_route",
];

export interface ErrandSummary {
  id: string;
  type: ErrandType;
  status: ErrandStatus;
  maxBudgetEtb: string | null;
  baseSourcingFeeEtb: number;
  distanceFeeEtb: number;
  serviceFeeEtb: number;
  customerRating: number | null;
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
    arrivedAt: string | null;
    completedAt: string | null;
  }[];
  inputs: { id: string; kind: string; content: string }[];
  receipt:
    | {
        photoUrl: string;
        declaredAmountEtb: number;
        approvedByCustomer: boolean;
        // Set once approval triggers the item-cost reimbursement charge —
        // open chargeCheckoutUrl the same way as escrow.checkoutUrl below.
        chargeCheckoutUrl: string | null;
        chargeStatus: "pending" | "held" | "released" | "refunded" | "partially_refunded" | "failed" | null;
      }
    | null;
  // The platform-fee charge created at errand creation — checkoutUrl is
  // only non-null while payment hasn't completed yet; open it right after
  // creating the errand.
  escrow: { checkoutUrl: string | null; status: string; provider: string } | null;
  statusEvents: { status: ErrandStatus; createdAt: string }[];
  runner: {
    id: string;
    user: { fullName: string | null; phone: string; photoUrl: string | null };
    currentLat: number | null;
    currentLng: number | null;
    vehicleType: "motorbike" | "bicycle" | "on_foot" | "car";
    rating: number;
  } | null;
  business: { id: string; name: string } | null;
  orderItems: {
    id: string;
    quantity: number;
    unitPriceEtb: number;
    product: { id: string; name: string };
  }[];
  chatMessages: {
    id: string;
    senderId: string;
    senderRole: "customer" | "runner";
    text: string | null;
    attachmentUrl: string | null;
    attachmentType: "image" | "voice" | null;
    durationMs: number | null;
    sentAt: string;
    readAt: string | null;
  }[];
}

// Prisma serializes Decimal fields as strings over JSON, even though the
// backend's TS types (and these client types) say `number` — coerce at the
// boundary so every consumer can trust arithmetic on these fields.
export function normalizeErrand<T extends ErrandSummary>(errand: T): T {
  return {
    ...errand,
    baseSourcingFeeEtb: Number(errand.baseSourcingFeeEtb),
    distanceFeeEtb: Number(errand.distanceFeeEtb),
    serviceFeeEtb: Number(errand.serviceFeeEtb),
    ...("receipt" in errand && (errand as unknown as ErrandDetail).receipt
      ? {
          receipt: {
            ...(errand as unknown as ErrandDetail).receipt,
            declaredAmountEtb: Number((errand as unknown as ErrandDetail).receipt!.declaredAmountEtb),
          },
        }
      : {}),
    ...("orderItems" in errand
      ? {
          orderItems: (errand as unknown as ErrandDetail).orderItems.map((item) => ({
            ...item,
            unitPriceEtb: Number(item.unitPriceEtb),
          })),
        }
      : {}),
  };
}

export async function createErrand(input: CreateErrandInput) {
  return normalizeErrand(await apiPost<ErrandDetail>("/errands", input));
}

// Retries payment on the SAME errand instead of creating a new one — used
// when the first checkout attempt failed, so tapping Retry doesn't leave a
// dead duplicate behind (or, worse, two live orders if an earlier "failed"
// attempt actually lands late).
export async function retryErrandPayment(id: string) {
  return normalizeErrand(await apiPatch<ErrandDetail>(`/errands/${id}/retry-payment`, {}));
}

// Re-checks directly with Chapa instead of waiting on the webhook, which
// has proven unreliable — called right after the in-app checkout browser
// closes, win or lose, since a dismiss doesn't necessarily mean it failed.
export async function verifyErrandPayment(id: string) {
  return normalizeErrand(await apiPatch<ErrandDetail>(`/errands/${id}/verify-payment`, {}));
}

export async function verifyItemCharge(id: string) {
  return normalizeErrand(await apiPatch<ErrandDetail>(`/errands/${id}/verify-item-charge`, {}));
}

export async function listMyErrands() {
  return (await apiGet<ErrandSummary[]>("/errands")).map(normalizeErrand);
}

export async function getErrand(id: string) {
  return normalizeErrand(await apiGet<ErrandDetail>(`/errands/${id}`));
}

export function updateErrandStatus(id: string, status: ErrandStatus) {
  return apiPatch<ErrandDetail>(`/errands/${id}/status`, { status });
}

export async function uploadChatMedia(errandId: string, uri: string, mimeType: string) {
  return apiUpload<{ url: string }>(`/errands/${errandId}/chat/upload`, uri, mimeType);
}

// Recorded on the New Errand form, before the errand exists yet — the
// returned url goes into CreateErrandDto.inputs as a voice_note input once
// the form is submitted.
export async function uploadVoiceNote(uri: string, mimeType: string) {
  return apiUpload<{ url: string }>("/errands/uploads/voice-note", uri, mimeType);
}

export async function cancelErrand(id: string) {
  return normalizeErrand(await apiPatch<ErrandDetail>(`/errands/${id}/cancel`, {}));
}

// Removes a cancelled order from the customer's own Orders list — the
// underlying record is untouched (see backend ErrandsService.removeFromHistory).
export async function removeErrand(id: string) {
  await apiDelete(`/errands/${id}`);
}

export async function approveReceipt(id: string) {
  return normalizeErrand(await apiPatch<ErrandDetail>(`/errands/${id}/receipt/approve`, {}));
}

export async function rejectReceipt(id: string) {
  return normalizeErrand(await apiPatch<ErrandDetail>(`/errands/${id}/receipt/reject`, {}));
}

export async function requestDifferentStore(id: string) {
  return normalizeErrand(await apiPatch<ErrandDetail>(`/errands/${id}/receipt/request-different-store`, {}));
}

export async function rateRunner(id: string, rating: number) {
  return normalizeErrand(await apiPost<ErrandDetail>(`/errands/${id}/rating`, { rating }));
}

// Idempotent on the backend — reuses the same token (and so the same URL)
// on repeat taps rather than minting a fresh link every time.
export async function shareErrand(id: string): Promise<string> {
  const { shareToken } = await apiPost<{ shareToken: string }>(`/errands/${id}/share`, {});
  return `${API_URL}/track/${shareToken}`;
}
