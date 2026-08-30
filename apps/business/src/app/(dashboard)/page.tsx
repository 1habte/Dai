"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

type Product = {
  id: string;
  name: string;
  description: string | null;
  priceEtb: string | number;
  inStock: boolean;
};

type Me = { id: string; products: Product[] };

export default function ProductsPage() {
  const supabase = createClient();
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { name: string; priceEtb: string }>>({});

  async function authHeaders() {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
    };
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/businesses/me`, { headers: await authHeaders(), cache: "no-store" });
      if (!res.ok) throw new Error(`API responded with ${res.status}`);
      const me: Me = await res.json();
      setBusinessId(me.id);
      setProducts(me.products);
      setDrafts(
        Object.fromEntries(
          me.products.map((p) => [p.id, { name: p.name, priceEtb: String(p.priceEtb) }]),
        ),
      );
    } catch {
      setError(`Could not reach backend at ${API_URL}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleStock(product: Product) {
    if (!businessId) return;
    setSavingId(product.id);
    await fetch(`${API_URL}/businesses/${businessId}/products/${product.id}`, {
      method: "PATCH",
      headers: await authHeaders(),
      body: JSON.stringify({ inStock: !product.inStock }),
    });
    setSavingId(null);
    await load();
  }

  async function saveEdit(productId: string) {
    if (!businessId) return;
    const draft = drafts[productId];
    setSavingId(productId);
    await fetch(`${API_URL}/businesses/${businessId}/products/${productId}`, {
      method: "PATCH",
      headers: await authHeaders(),
      body: JSON.stringify({ name: draft.name, priceEtb: Number(draft.priceEtb) }),
    });
    setSavingId(null);
    await load();
  }

  async function remove(productId: string) {
    if (!businessId) return;
    setSavingId(productId);
    await fetch(`${API_URL}/businesses/${businessId}/products/${productId}`, {
      method: "DELETE",
      headers: await authHeaders(),
    });
    setSavingId(null);
    await load();
  }

  return (
    <main className="flex-1 p-8 max-w-3xl mx-auto w-full">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-navy)]">Products</h1>
          <p className="text-[var(--color-slate)]">Manage your catalog</p>
        </div>
        <Link
          href="/products/new"
          className="cursor-pointer rounded-lg bg-[var(--color-amber)] px-4 py-2 text-sm font-semibold text-[var(--color-navy)]"
        >
          Add Product
        </Link>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 mb-6 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      )}

      {!loading && !error && products.length === 0 && (
        <p className="text-[var(--color-slate)]">No products yet — add your first one.</p>
      )}

      <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200">
        {products.map((p) => {
          const draft = drafts[p.id] ?? { name: p.name, priceEtb: String(p.priceEtb) };
          const busy = savingId === p.id;
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <input
                className="w-40 rounded border border-gray-300 px-2 py-1 text-sm text-[var(--color-navy)]"
                value={draft.name}
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [p.id]: { ...draft, name: e.target.value } }))
                }
              />
              <input
                className="w-24 rounded border border-gray-300 px-2 py-1 text-sm text-[var(--color-navy)]"
                type="number"
                value={draft.priceEtb}
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [p.id]: { ...draft, priceEtb: e.target.value } }))
                }
              />
              <span className="text-xs text-[var(--color-slate)]">ETB</span>

              <button
                onClick={() => saveEdit(p.id)}
                disabled={busy}
                className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-[var(--color-slate)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Save
              </button>

              <button
                onClick={() => toggleStock(p)}
                disabled={busy}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  p.inStock ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-500"
                }`}
              >
                {p.inStock ? "In stock" : "Out of stock"}
              </button>

              <button
                onClick={() => remove(p.id)}
                disabled={busy}
                className="ml-auto cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Delete
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
