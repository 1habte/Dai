"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { ConfirmDialog } from "@/components/ConfirmDialog";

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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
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
    setConfirmDeleteId(null);
  }

  if (products.length === 0) {
    return <p className="text-white/60">No products yet — add your first one.</p>;
  }

  return (
    <div className="space-y-3">
      {products.map((p) => {
        const draft = drafts[p.id] ?? { name: p.name, priceEtb: String(p.priceEtb) };
        const busy = savingId === p.id;
        return (
          <div
            key={p.id}
            className="rounded-xl border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/[0.08]"
          >
            <div className="flex flex-wrap items-center gap-3">
              <input
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none transition-colors focus:border-[var(--color-amber)]"
                value={draft.name}
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [p.id]: { ...draft, name: e.target.value } }))
                }
              />
              <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2">
                <input
                  className="w-16 text-sm text-white outline-none"
                  type="number"
                  value={draft.priceEtb}
                  onChange={(e) =>
                    setDrafts((d) => ({ ...d, [p.id]: { ...draft, priceEtb: e.target.value } }))
                  }
                />
                <span className="text-xs text-white/50">ETB</span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              {busy ? (
                <div className="flex h-9 flex-1 items-center justify-center">
                  <Dots variant="onDark" />
                </div>
              ) : (
                <>
                  <button
                    onClick={() => saveEdit(p.id)}
                    className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => toggleStock(p)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                      p.inStock
                        ? "bg-green-500/15 text-green-400 hover:bg-green-500/25"
                        : "bg-white/10 text-white/50 hover:bg-white/15"
                    }`}
                  >
                    {p.inStock ? "In stock" : "Out of stock"}
                  </button>
                  <button
                    onClick={() => setConfirmDeleteId(p.id)}
                    className="ml-auto cursor-pointer rounded-lg border border-red-400/30 px-3 py-1.5 text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete this product?"
        message="This can't be undone — customers won't be able to order it anymore."
        confirmLabel="Delete"
        danger
        loading={savingId === confirmDeleteId}
        onConfirm={() => confirmDeleteId && remove(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
