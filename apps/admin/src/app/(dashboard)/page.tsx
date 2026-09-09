import { createClient } from "@/lib/supabase/server";
import { DispatchList } from "./DispatchList";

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

const ACTIVE_STATUSES = new Set(["runner_assigned", "sourcing", "purchased", "en_route"]);
const DONE_STATUSES = new Set(["delivered", "completed"]);
const ISSUE_STATUSES = new Set(["cancelled", "disputed"]);

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export default async function DispatchDashboard() {
  const { errands, onlineRunners, error } = await getErrands();

  const doneErrands = errands.filter((e) => DONE_STATUSES.has(e.status));
  const revenueEtb = doneErrands.reduce(
    (sum, e) => sum + Number(e.baseSourcingFeeEtb) + Number(e.distanceFeeEtb),
    0,
  );

  const stats = [
    {
      label: "Total errands",
      // Cancelled/disputed ones are tracked separately under "Issues" —
      // counting them here too made this read as "everything that ever
      // happened" instead of "the errands actually in the funnel."
      value: errands.filter((e) => !ISSUE_STATUSES.has(e.status)).length,
    },
    { label: "Active", value: errands.filter((e) => ACTIVE_STATUSES.has(e.status)).length },
    {
      label: "Completed today",
      value: errands.filter((e) => DONE_STATUSES.has(e.status) && isToday(e.createdAt)).length,
    },
    {
      label: "Issues",
      value: errands.filter((e) => ISSUE_STATUSES.has(e.status)).length,
      warn: true,
    },
    { label: "Online runners", value: onlineRunners },
    { label: "Revenue collected", value: `${revenueEtb.toLocaleString()} ETB` },
  ];

  return (
    <main className="p-8 max-w-5xl mx-auto w-full">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-white">Dispatch</h1>
        <p className="text-white/60">On-demand errands &amp; delivery — live queue</p>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 px-4 py-3 mb-6 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      )}

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/[0.08]"
          >
            <p
              className={`text-2xl font-bold ${"warn" in s && s.warn && Number(s.value) > 0 ? "text-[var(--color-danger)]" : "text-white"}`}
            >
              {s.value}
            </p>
            <p className="text-xs text-white/60">{s.label}</p>
          </div>
        ))}
      </div>

      {!error && <DispatchList errands={errands} />}
    </main>
  );
}
