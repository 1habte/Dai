import { apiGet, apiPost } from "./api";
import { ErrandDetail, normalizeErrand } from "./errands";

export interface Product {
  id: string;
  name: string;
  description: string | null;
  priceEtb: number;
  inStock: boolean;
}

export interface Business {
  id: string;
  name: string;
  description: string | null;
  phone: string;
  lat: number;
  lng: number;
  addressLabel: string | null;
  products: Product[];
}

// Prisma serializes Decimal fields as strings over JSON — coerce at the
// boundary, same pattern as lib/errands.ts' normalizeErrand.
function normalizeBusiness(business: Business): Business {
  return {
    ...business,
    products: business.products.map((p) => ({ ...p, priceEtb: Number(p.priceEtb) })),
  };
}

export async function listBusinesses() {
  return (await apiGet<Business[]>("/businesses")).map(normalizeBusiness);
}

export async function getBusiness(id: string) {
  return normalizeBusiness(await apiGet<Business>(`/businesses/${id}`));
}

export async function createBusinessOrder(
  businessId: string,
  items: { productId: string; quantity: number }[],
  dropoff: { lat: number; lng: number; label?: string },
) {
  return normalizeErrand(
    await apiPost<ErrandDetail>("/errands/business-order", { businessId, items, dropoff }),
  );
}
