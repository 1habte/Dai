import { createClient } from "@/lib/supabase/server";
import { DispatchDashboardClient } from "./DispatchDashboardClient";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

// Hand-declared to match the backend's actual JSON response rather than
// trusting @runnr/types, which has drifted from the real Prisma schema
// elsewhere in this project (see apps/customer/lib/errands.ts for the same
// pattern). Decimal fields (baseSourcingFeeEtb etc.) serialize as strings.
export type Errand = {
  id: string;
  type: string;
  status: string;
  createdAt: string;
  maxBudgetEtb: string | null;
  baseSourcingFeeEtb: string;
  distanceFeeEtb: string;
  serviceFeeEtb: string;
  customer: { fullName: string | null; phone: string };
  runner: { user: { fullName: string | null; phone: string } } | null;
  stops: { order: number; type: string; label: string | null }[];
};

async function getErrands(): Promise<{ errands: Errand[]; onlineRunners: number; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const headers = { Authorization: `Bearer ${session?.access_token}` };

    const [errandsRes, runnersRes] = await Promise.all([
      fetch(`${API_URL}/errands/all`, { headers, cache: "no-store" }),
      fetch(`${API_URL}/runners/applications?status=approved`, { headers, cache: "no-store" }),
    ]);
    if (!errandsRes.ok) throw new Error(`API responded with ${errandsRes.status}`);

    const errands = await errandsRes.json();
    const runners: { isOnline: boolean }[] = runnersRes.ok ? await runnersRes.json() : [];
    return { errands, onlineRunners: runners.filter((r) => r.isOnline).length };
  } catch {
    return { errands: [], onlineRunners: 0, error: `Could not reach backend at ${API_URL}` };
  }
}

export default async function DispatchDashboard() {
  const { errands, onlineRunners, error } = await getErrands();

  return (
    <main className="p-8 max-w-5xl mx-auto w-full">
      {error ? (
        <>
          <header className="mb-8">
            <h1 className="text-2xl font-bold text-white">Dispatch</h1>
            <p className="text-white/60">On-demand errands &amp; delivery — live queue</p>
          </header>
          <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 px-4 py-3 mb-6 text-sm">
            {error}. Start the backend with <code>npm run dev:backend</code>.
          </div>
        </>
      ) : (
        <DispatchDashboardClient errands={errands} onlineRunners={onlineRunners} />
      )}
    </main>
  );
}
