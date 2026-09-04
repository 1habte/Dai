import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

// Hand-declared to match the backend's actual JSON response rather than
// trusting @runnr/types, which has drifted from the real Prisma schema
// elsewhere in this project (see apps/customer/lib/errands.ts for the same
// pattern). Decimal fields (baseSourcingFeeEtb etc.) serialize as strings.
type Errand = {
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

const STOP_TYPE_LABELS: Record<string, string> = {
  pickup: "Pickup",
  dropoff: "Drop-off",
  service_location: "Location",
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

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

type FilterKey = "all" | "requested" | "active" | "completed" | "issues";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "requested", label: "Requested" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "issues", label: "Issues" },
];

function matchesFilter(status: string, filter: FilterKey): boolean {
  if (filter === "all") return true;
  if (filter === "requested") return status === "requested";
  if (filter === "active") return ACTIVE_STATUSES.has(status);
  if (filter === "completed") return DONE_STATUSES.has(status);
  return ISSUE_STATUSES.has(status);
}

export default async function DispatchDashboard({ searchParams }: PageProps<"/">) {
  const { filter: rawFilter } = await searchParams;
  const filter: FilterKey = FILTERS.some((f) => f.key === rawFilter) ? (rawFilter as FilterKey) : "all";
  const { errands, error } = await getErrands();
  const filtered = errands.filter((e) => matchesFilter(e.status, filter));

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

      {!error && errands.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <Link
                key={f.key}
                href={f.key === "all" ? "/" : { pathname: "/", query: { filter: f.key } }}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--color-amber)] text-white"
                    : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                }`}
              >
                {f.label}
              </Link>
            );
          })}
        </div>
      )}

      {!error && errands.length === 0 && <p className="text-white/60">No errands yet.</p>}
      {!error && errands.length > 0 && filtered.length === 0 && (
        <p className="text-white/60">No errands match this filter.</p>
      )}

      <div className="space-y-3">
        {filtered.map((errand) => {
          const total =
            Number(errand.maxBudgetEtb ?? 0) + Number(errand.baseSourcingFeeEtb) + Number(errand.distanceFeeEtb);
          const sortedStops = [...errand.stops].sort((a, b) => a.order - b.order);

          return (
            <details
              key={errand.id}
              className="group rounded-xl border border-white/10 bg-white/5 transition-colors open:bg-white/[0.08] hover:bg-white/[0.08]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">
                    {errand.customer.fullName ?? errand.customer.phone}
                  </p>
                  <p className="truncate text-sm text-white/60">{TYPE_LABELS[errand.type] ?? errand.type}</p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColorClasses(errand.status)}`}
                  >
                    {STATUS_LABELS[errand.status] ?? errand.status}
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    className="h-4 w-4 flex-shrink-0 text-white/40 transition-transform group-open:rotate-180"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                  </svg>
                </div>
              </summary>

              <div className="space-y-3 border-t border-white/10 px-4 py-3 text-sm">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-white/40">Errand ID</p>
                    <p className="truncate font-mono text-xs text-white/50">{errand.id}</p>
                  </div>
                  <div>
                    <p className="text-xs text-white/40">Requested</p>
                    <p className="text-white/80">{formatDateTime(errand.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-white/40">Customer phone</p>
                    <p className="text-white/80">{errand.customer.phone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-white/40">Envoy</p>
                    {errand.runner ? (
                      <p className="font-medium text-white">
                        {errand.runner.user.fullName ?? errand.runner.user.phone}
                      </p>
                    ) : (
                      <p className="italic text-white/40">Not yet assigned</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-white/40">Total (est.)</p>
                    <p className="font-semibold text-[var(--color-amber)]">{total.toLocaleString()} ETB</p>
                  </div>
                </div>

                {sortedStops.length > 0 && (
                  <div>
                    <p className="mb-1 text-xs text-white/40">Stops</p>
                    <ul className="space-y-1">
                      {sortedStops.map((stop, i) => (
                        <li key={i} className="text-white/80">
                          <span
                            className={`font-medium ${
                              stop.type === "dropoff" ? "text-[var(--color-amber)]" : "text-sky-300"
                            }`}
                          >
                            {STOP_TYPE_LABELS[stop.type] ?? stop.type}:
                          </span>{" "}
                          {stop.label ?? "—"}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </main>
  );
}
