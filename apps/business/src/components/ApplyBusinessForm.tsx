"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "./Dots";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

// No geocoding is wired up anywhere in the project yet (same limitation the
// customer app's errand-creation flow accepts) — pin every new business to
// the city center until real address lookup exists.
const ADDIS_ABABA_CENTER = { lat: 9.005, lng: 38.7635 };

export function ApplyBusinessForm() {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLabel, setAddressLabel] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = name.trim().length > 1 && phone.trim().length > 4 && !loading;

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/businesses/apply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          phone: phone.trim(),
          addressLabel: addressLabel.trim() || undefined,
          ...ADDIS_ABABA_CENTER,
        }),
      });
      if (!res.ok) throw new Error(`API responded with ${res.status}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-navy)] px-6">
      <div className="w-full max-w-sm">
        <h1 className="mb-1 text-2xl font-bold text-white">Register your business</h1>
        <p className="mb-8 text-sm text-[#B9C4D0]">
          We&apos;ll review your application before it goes live.
        </p>

        <input
          className="mb-3 w-full rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-white outline-none placeholder:text-[#9AA6B2]"
          placeholder="Business name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <textarea
          className="mb-3 w-full rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-white outline-none"
          placeholder="Description (optional)"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <input
          className="mb-3 w-full rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-white outline-none"
          placeholder="Contact phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <input
          className="mb-4 w-full rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-white outline-none"
          placeholder="Address (e.g. Bole, near Edna Mall)"
          value={addressLabel}
          onChange={(e) => setAddressLabel(e.target.value)}
        />

        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

        <button
          className="flex w-full cursor-pointer items-center justify-center rounded-2xl bg-[var(--color-amber)] py-3 font-bold text-[var(--color-navy)] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!canSubmit}
          onClick={submit}
        >
          {loading ? <Dots variant="onAmber" /> : "Submit Application"}
        </button>
      </div>
    </main>
  );
}
