"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";

export type Product = {
  id: string;
  name: string;
  description: string | null;
  priceEtb: string | number;
  inStock: boolean;
};

export function ProductsList({
  businessId,
  initialProducts,
  apiUrl,
}: {
  businessId: string;
  initialProducts: Product[];
  apiUrl: string;
}) {
  const supabase = createClient();
  const [products, setProducts] = useState(initialProducts);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { name: string; priceEtb: string }>>(
    Object.fromEntries(initialProducts.map((p) => [p.id, { name: p.name, priceEtb: String(p.priceEtb) }])),
  );

  async function authHeaders() {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
    };
  }

  async function reload() {
    const res = await fetch(`${apiUrl}/businesses/${businessId}`, {
      headers: await authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return;
    const business: { products: Product[] } = await res.json();
    setProducts(business.products);
    setDrafts(
      Object.fromEntries(business.products.map((p) => [p.id, { name: p.name, priceEtb: String(p.priceEtb) }])),
    );
  }

  async function toggleStock(product: Product) {
    setSavingId(product.id);
    await fetch(`${apiUrl}/businesses/${businessId}/products/${product.id}`, {
      method: "PATCH",
      headers: await authHeaders(),
      body: JSON.stringify({ inStock: !product.inStock }),
    });
    await reload();
    setSavingId(null);
  }

  async function saveEdit(productId: string) {
    const draft = drafts[productId];
    setSavingId(productId);
    await fetch(`${apiUrl}/businesses/${businessId}/products/${productId}`, {
      method: "PATCH",
      headers: await authHeaders(),
      body: JSON.stringify({ name: draft.name, priceEtb: Number(draft.priceEtb) }),
    });
    await reload();
    setSavingId(null);
  }

  async function remove(productId: string) {
    setSavingId(productId);
    await fetch(`${apiUrl}/businesses/${businessId}/products/${productId}`, {
      method: "DELETE",
      headers: await authHeaders(),
    });
    await reload();
    setSavingId(null);
  }

  if (products.length === 0) {
    return <p className="text-[var(--color-slate)]">No products yet — add your first one.</p>;
  }

  return (
    <div className="space-y-3">
      {products.map((p) => {
        const draft = drafts[p.id] ?? { name: p.name, priceEtb: String(p.priceEtb) };
        const busy = savingId === p.id;
        return (
          <div
            key={p.id}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="flex flex-wrap items-center gap-3">
              <input
                className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-[var(--color-navy)] outline-none focus:border-[var(--color-amber)]"
                value={draft.name}
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [p.id]: { ...draft, name: e.target.value } }))
                }
              />
              <div className="flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2">
                <input
                  className="w-16 text-sm text-[var(--color-navy)] outline-none"
                  type="number"
                  value={draft.priceEtb}
                  onChange={(e) =>
                    setDrafts((d) => ({ ...d, [p.id]: { ...draft, priceEtb: e.target.value } }))
                  }
                />
                <span className="text-xs text-[var(--color-slate)]">ETB</span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              {busy ? (
                <div className="flex h-9 flex-1 items-center justify-center">
                  <Dots />
                </div>
              ) : (
                <>
                  <button
                    onClick={() => saveEdit(p.id)}
                    className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-[var(--color-slate)] transition-colors hover:bg-gray-50"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => toggleStock(p)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                      p.inStock ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                    }`}
                  >
                    {p.inStock ? "In stock" : "Out of stock"}
                  </button>
                  <button
                    onClick={() => remove(p.id)}
                    className="ml-auto cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
