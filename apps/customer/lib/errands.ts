import type { ImageSourcePropType } from "react-native";
import { apiGet, apiPatch, apiPost } from "./api";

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

export interface PillarOption {
  label: string;
  type: ErrandType;
  hint: string;
}

export interface Pillar {
  key: "do" | "find" | "send";
  word: string;
  tagline: string;
  icon: "checkmark-done-outline" | "basket-outline" | "cube-outline";
  // Real branded photography for the Home screen pillar cards. Find has none
  // yet — the illustration we were given uses off-brand colors and invented
  // sub-brand names ("RUNNR Supermarket" etc.) that don't exist in this app,
  // so it falls back to the icon badge below until a real one is supplied.
  image?: ImageSourcePropType;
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
    tagline: "Send someone to do it",
    icon: "checkmark-done-outline",
    image: require("../assets/pillar_do.png"),
    options: [
      {
        label: "Queue Holding",
        type: "queue_holding",
        hint: "e.g. Stand in line at CBE Bole branch",
      },
      {
        label: "Document Copy & Delivery",
        type: "document_service",
        hint: "e.g. Print and bind 20 pages, deliver to my office",
      },
      {
        label: "Shoe Polishing",
        type: "service_dropoff",
        hint: "e.g. Pick up my black shoes, get them polished",
      },
      { label: "Other Task", type: "multi_stop", hint: "Describe the task" },
    ],
  },
  {
    key: "find",
    word: "Find",
    tagline: "Buy it from anywhere",
    icon: "basket-outline",
    options: [
      {
        label: "Unlisted Market Item",
        type: "custom_procurement",
        hint: "e.g. Berbere spice mix from Merkato",
      },
      {
        label: "Informal Shop or Pharmacy",
        type: "custom_procurement",
        hint: "e.g. A specific medicine from a local pharmacy",
      },
      { label: "Forgotten Item", type: "forgotten_essentials", hint: "e.g. My keys from home" },
      { label: "Other", type: "custom_procurement", hint: "Describe what you need" },
    ],
  },
  {
    key: "send",
    word: "Send",
    tagline: "Get it from A to B",
    icon: "cube-outline",
    image: require("../assets/pillar_send.png"),
    options: [
      {
        label: "Send a Parcel",
        type: "parcel_transport",
        hint: "e.g. Deliver keys to my friend in Bole",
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
  statusEvents: { status: ErrandStatus; createdAt: string }[];
  runner: { id: string; user: { fullName: string | null; phone: string } } | null;
  business: { id: string; name: string } | null;
  orderItems: {
    id: string;
    quantity: number;
    unitPriceEtb: number;
    product: { id: string; name: string };
  }[];
}

// Prisma serializes Decimal fields as strings over JSON, even though the
// backend's TS types (and these client types) say `number` — coerce at the
// boundary so every consumer can trust arithmetic on these fields.
export function normalizeErrand<T extends ErrandSummary>(errand: T): T {
  return {
    ...errand,
    maxBudgetEtb: errand.maxBudgetEtb == null ? null : Number(errand.maxBudgetEtb),
    baseSourcingFeeEtb: Number(errand.baseSourcingFeeEtb),
    distanceFeeEtb: Number(errand.distanceFeeEtb),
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

export async function listMyErrands() {
  return (await apiGet<ErrandSummary[]>("/errands")).map(normalizeErrand);
}

export async function getErrand(id: string) {
  return normalizeErrand(await apiGet<ErrandDetail>(`/errands/${id}`));
}

export function updateErrandStatus(id: string, status: ErrandStatus) {
  return apiPatch<ErrandDetail>(`/errands/${id}/status`, { status });
}
