import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

// Hand-declared to match the backend's actual JSON response rather than
// trusting @runnr/types, which has drifted from the real Prisma schema
// elsewhere in this project (see apps/customer/lib/errands.ts for the same
// pattern) — createdAt in particular isn't on the shared package's type.
type Errand = {
  id: string;
  type: string;
  status: string;
  createdAt: string;
};

async function getErrands(): Promise<{ errands: Errand[]; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${API_URL}/errands`, {
      headers: { Authorization: `Bearer ${session?.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`API responded with ${res.status}`);
    return { errands: await res.json() };
  } catch {
    return { errands: [], error: `Could not reach backend at ${API_URL}` };
  }
}

const ACTIVE_STATUSES = new Set(["runner_assigned", "sourcing", "purchased", "en_route"]);
const DONE_STATUSES = new Set(["delivered", "completed"]);
const ISSUE_STATUSES = new Set(["cancelled", "disputed"]);

// Same three-way grouping the customer app's tracking screen and Orders
// list use for their status pill/badge — keeps "what state is this in"
// reading consistently for both the customer and the person dispatching it.
function statusColorClasses(status: string): string {
  if (ISSUE_STATUSES.has(status)) return "bg-red-500/15 text-red-400";
  if (DONE_STATUSES.has(status)) return "bg-emerald-500/15 text-emerald-400";
  return "bg-[var(--color-amber)]/15 text-[var(--color-amber)]";
}

const STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  escrow_held: "Payment Held",
  runner_assigned: "Envoy Assigned",
  sourcing: "Sourcing",
  awaiting_customer_approval: "Awaiting Approval",
  purchased: "Purchased",
  en_route: "On The Way",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

const TYPE_LABELS: Record<string, string> = {
  custom_procurement: "Find & Buy",
  forgotten_essentials: "Forgotten Item",
  parcel_transport: "Parcel",
  document_service: "Print / Copy",
  queue_holding: "Queue Holding",
  service_dropoff: "Service Drop-off",
  multi_stop: "Multi-Stop",
  business_order: "Shop Order",
};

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
  const { errands, error } = await getErrands();

  const stats = [
    { label: "Total errands", value: errands.length },
    { label: "Requested", value: errands.filter((e) => e.status === "requested").length },
    { label: "Active", value: errands.filter((e) => ACTIVE_STATUSES.has(e.status)).length },
    {
      label: "Completed today",
      value: errands.filter((e) => DONE_STATUSES.has(e.status) && isToday(e.createdAt)).length,
    },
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

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/[0.08]"
          >
            <p className="text-2xl font-bold text-white">{s.value}</p>
            <p className="text-xs text-white/60">{s.label}</p>
          </div>
        ))}
      </div>

      {!error && errands.length === 0 && <p className="text-white/60">No errands yet.</p>}

      <div className="space-y-3">
        {errands.map((errand) => (
          <div
            key={errand.id}
            className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition-colors hover:bg-white/[0.08]"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-white">{TYPE_LABELS[errand.type] ?? errand.type}</p>
              <p className="truncate text-sm text-white/60">#{errand.id}</p>
            </div>
            <span
              className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${statusColorClasses(errand.status)}`}
            >
              {STATUS_LABELS[errand.status] ?? errand.status}
            </span>
          </div>
        ))}
      </div>
    </main>
  );
}
