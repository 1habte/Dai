"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export default function NewProductPage() {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priceEtb, setPriceEtb] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = name.trim().length > 1 && Number(priceEtb) > 0 && !loading;

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const meRes = await fetch(`${API_URL}/businesses/me`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
        cache: "no-store",
      });
      const me: { id: string } = await meRes.json();

      const res = await fetch(`${API_URL}/businesses/${me.id}/products`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          priceEtb: Number(priceEtb),
        }),
      });
      if (!res.ok) throw new Error(`API responded with ${res.status}`);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <main className="flex-1 p-8 max-w-md mx-auto w-full">
      <h1 className="mb-6 text-2xl font-bold text-white">Add Product</h1>

      <div className="rounded-xl border border-white/10 bg-white/5 p-5">
        <input
          className="mb-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none transition-colors placeholder:text-white/40 focus:border-[var(--color-amber)]"
          placeholder="Product name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <textarea
          className="mb-3 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none transition-colors placeholder:text-white/40 focus:border-[var(--color-amber)]"
          placeholder="Description (optional)"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <input
          className="mb-4 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none transition-colors placeholder:text-white/40 focus:border-[var(--color-amber)]"
          type="number"
          placeholder="Price (ETB)"
          value={priceEtb}
          onChange={(e) => setPriceEtb(e.target.value)}
        />

        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

        <button
          className="flex w-full cursor-pointer items-center justify-center rounded-lg bg-[var(--color-amber)] py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!canSubmit}
          onClick={submit}
        >
          {loading ? <Dots variant="onAmber" /> : "Add Product"}
        </button>
      </div>
    </main>
  );
}
