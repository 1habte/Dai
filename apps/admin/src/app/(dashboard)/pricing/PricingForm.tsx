"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";

export type PricingConfig = {
  doBaseFeeEtb: string | number;
  doFeePerKmEtb: string | number;
  findBaseFeeEtb: string | number;
  findFeePerKmEtb: string | number;
  sendBaseFeeEtb: string | number;
  sendFeePerKmEtb: string | number;
  serviceFeeEtb: string | number;
};

// The backend's GET /pricing actually returns the full PricingConfig row —
// id and updatedAt included — even though this type only names the fee
// fields. Deriving values/canSave/the save payload from just these keys
// (rather than every key initialPricing happens to have) keeps `id:
// "default"` and an ISO date string out of the numeric validation below.
const FIELD_KEYS = [
  "doBaseFeeEtb",
  "doFeePerKmEtb",
  "findBaseFeeEtb",
  "findFeePerKmEtb",
  "sendBaseFeeEtb",
  "sendFeePerKmEtb",
  "serviceFeeEtb",
] as const;

const PILLARS = [
  {
    key: "do" as const,
    word: "Do",
    baseField: "doBaseFeeEtb" as const,
    perKmField: "doFeePerKmEtb" as const,
    hint: "Queue holding, document copy & delivery, shoe polishing, and other tasks.",
  },
  {
    key: "find" as const,
    word: "Find",
    baseField: "findBaseFeeEtb" as const,
    perKmField: "findFeePerKmEtb" as const,
    hint: "Unlisted market sourcing, informal shops or pharmacies, and shop catalog orders.",
  },
  {
    key: "send" as const,
    word: "Send",
    baseField: "sendBaseFeeEtb" as const,
    perKmField: "sendFeePerKmEtb" as const,
    hint: "Parcel delivery from one point to another.",
  },
];

export function PricingForm({
  initialPricing,
  apiUrl,
}: {
  initialPricing: PricingConfig;
  apiUrl: string;
}) {
  const supabase = createClient();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(FIELD_KEYS.map((k) => [k, String(initialPricing[k])])),
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSave = Object.values(values).every((v) => Number(v) >= 0) && !saving;

  function setField(field: string, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setSaved(false);
  }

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
        body: JSON.stringify(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)]))),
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
    <div>
      <div className="space-y-4">
        {PILLARS.map((pillar) => (
          <div key={pillar.key} className="rounded-xl border border-white/10 bg-white/5 p-6">
            <h2 className="mb-1 text-base font-bold text-white">
              Dai <span className="text-[var(--color-amber)]">{pillar.word}</span>
            </h2>
            <p className="mb-5 text-xs text-white/50">{pillar.hint}</p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-white/80">Base fee (ETB)</label>
                <input
                  type="number"
                  min={0}
                  value={values[pillar.baseField]}
                  onChange={(e) => setField(pillar.baseField, e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white outline-none transition-colors focus:border-[var(--color-amber)]"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-white/80">Fee per km (ETB)</label>
                <input
                  type="number"
                  min={0}
                  value={values[pillar.perKmField]}
                  onChange={(e) => setField(pillar.perKmField, e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white outline-none transition-colors focus:border-[var(--color-amber)]"
                />
              </div>
            </div>
          </div>
        ))}

        <div className="rounded-xl border border-white/10 bg-white/5 p-6">
          <h2 className="mb-1 text-base font-bold text-white">Service fee</h2>
          <p className="mb-5 text-xs text-white/50">
            A flat platform fee added on top of every errand's base + distance fee, across all
            pillars. Unlike those, it's never paid out to the runner.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-white/80">Service fee (ETB)</label>
              <input
                type="number"
                min={0}
                value={values.serviceFeeEtb}
                onChange={(e) => setField("serviceFeeEtb", e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-white outline-none transition-colors focus:border-[var(--color-amber)]"
              />
            </div>
          </div>
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

      <div className="mt-6 flex items-center gap-3">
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
