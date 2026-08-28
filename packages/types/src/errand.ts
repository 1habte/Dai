/** The distinct errand shapes discussed for the product — each prices and flows differently. */
export type ErrandType =
  | "custom_procurement" // find & buy an unlisted item (book, cosmetics, spare part)
  | "forgotten_essentials" // third-party handoff pickup and delivery
  | "parcel_transport" // point-to-point, no purchase involved
  | "document_service" // print/copy/bind, original must return to customer
  | "queue_holding" // time-based, runner holds a physical line
  | "service_dropoff" // item leaves, gets serviced by a third party, returns (shoe shine, repair, tailoring)
  | "multi_stop"; // ordered chain of stops, each may be one of the above

export type ErrandInputKind = "text" | "voice_note" | "photo" | "pdf";

export interface ErrandInput {
  kind: ErrandInputKind;
  /** URL into object storage (R2) for voice_note / photo / pdf; raw text for "text". */
  content: string;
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

export interface GeoPoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface ErrandStop {
  order: number;
  type: "pickup" | "dropoff" | "service_location";
  location: GeoPoint;
  contactName?: string;
  contactPhone?: string;
  handoffCode?: string;
  completedAt?: string;
}

export interface ReceiptProof {
  photoUrl: string;
  declaredAmountEtb: number;
  uploadedAt: string;
  approvedByCustomer: boolean;
  approvedAt?: string;
}

export interface Errand {
  id: string;
  customerId: string;
  runnerId?: string;
  type: ErrandType;
  status: ErrandStatus;
  inputs: ErrandInput[];
  stops: ErrandStop[];
  maxBudgetEtb?: number;
  baseSourcingFeeEtb: number;
  distanceFeeEtb: number;
  waitTimeFeeEtb?: number;
  receipt?: ReceiptProof;
  createdAt: string;
  updatedAt: string;
}
