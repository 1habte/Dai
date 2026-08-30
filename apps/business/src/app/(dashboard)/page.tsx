import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductsList, type Product } from "./ProductsList";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

async function getMe(): Promise<{ businessId: string | null; products: Product[]; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${API_URL}/businesses/me`, {
      headers: { Authorization: `Bearer ${session?.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`API responded with ${res.status}`);
    const me: { id: string; products: Product[] } = await res.json();
    return { businessId: me.id, products: me.products };
  } catch {
    return { businessId: null, products: [], error: `Could not reach backend at ${API_URL}` };
  }
}

export default async function ProductsPage() {
  const { businessId, products, error } = await getMe();

  return (
    <main className="flex-1 p-8 max-w-3xl mx-auto w-full">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-navy)]">Products</h1>
          <p className="text-[var(--color-slate)]">Manage your catalog</p>
        </div>
        <Link
          href="/products/new"
          className="cursor-pointer rounded-lg bg-[var(--color-amber)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Add Product
        </Link>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 mb-6 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      )}

      {!error && businessId && (
        <ProductsList businessId={businessId} initialProducts={products} apiUrl={API_URL} />
      )}
    </main>
  );
}
