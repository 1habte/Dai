import { createClient } from "@/lib/supabase/server";
import { PricingForm, type PricingConfig } from "./PricingForm";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

async function getPricing(): Promise<{ pricing: PricingConfig | null; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${API_URL}/pricing`, {
      headers: { Authorization: `Bearer ${session?.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`API responded with ${res.status}`);
    return { pricing: await res.json() };
  } catch {
    return { pricing: null, error: `Could not reach backend at ${API_URL}` };
  }
}

export default async function PricingPage() {
  const { pricing, error } = await getPricing();

  return (
    <main className="p-8 max-w-2xl mx-auto w-full">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-white">Pricing</h1>
        <p className="text-white/60">Rates used to price every new errand</p>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 px-4 py-3 mb-6 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      )}

      {pricing && <PricingForm initialPricing={pricing} apiUrl={API_URL} />}
    </main>
  );
}
