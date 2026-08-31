"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";

export type PricingConfig = {
  baseSourcingFeeEtb: string | number;
  feePerKmEtb: string | number;
};

export function PricingForm({
  initialPricing,
  apiUrl,
}: {
  initialPricing: PricingConfig;
  apiUrl: string;
}) {
  const supabase = createClient();
  const [baseFee, setBaseFee] = useState(String(initialPricing.baseSourcingFeeEtb));
  const [perKm, setPerKm] = useState(String(initialPricing.feePerKmEtb));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSave = Number(baseFee) >= 0 && Number(perKm) >= 0 && !saving;

  async function save() {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${apiUrl}/pricing`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          baseSourcingFeeEtb: Number(baseFee),
          feePerKmEtb: Number(perKm),
        }),
      });
      if (!res.ok) throw new Error(`API responded with ${res.status}`);
      setSaved(true);
    } catch {
      setError("Could not save — try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-6">
      <div className="mb-5">
        <label className="mb-2 block text-sm font-medium text-white/80">
          Base sourcing fee (ETB)
        </label>
        <input
          type="number"
          min={0}
          value={baseFee}
          onChange={(e) => {
            setBaseFee(e.target.value);
            setSaved(false);
          }}
          className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white outline-none transition-colors focus:border-[var(--color-amber)]"
        />
        <p className="mt-1.5 text-xs text-white/50">Flat fee applied to every new errand.</p>
      </div>

      <div className="mb-6">
        <label className="mb-2 block text-sm font-medium text-white/80">
          Fee per kilometer (ETB)
        </label>
        <input
          type="number"
          min={0}
          value={perKm}
          onChange={(e) => {
            setPerKm(e.target.value);
            setSaved(false);
          }}
          className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white outline-none transition-colors focus:border-[var(--color-amber)]"
        />
        <p className="mt-1.5 text-xs text-white/50">
          Multiplied by the distance between the first and last stop.
        </p>
      </div>

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={!canSave}
          className="flex w-28 cursor-pointer items-center justify-center rounded-lg bg-[var(--color-amber)] py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? <Dots variant="onDark" /> : "Save"}
        </button>
        {saved && <span className="text-sm text-white/60">Saved.</span>}
      </div>

      <p className="mt-6 border-t border-white/10 pt-4 text-xs text-white/40">
        Changes apply immediately to every errand created after saving. Existing errands keep the
        rate they were created with.
      </p>
    </div>
  );
}
