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
        <h1 className="text-2xl font-bold text-[var(--color-navy)]">Dispatch</h1>
        <p className="text-[var(--color-slate)]">On-demand errands &amp; delivery — live queue</p>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 mb-6 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      )}

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
          >
            <p className="text-2xl font-bold text-[var(--color-navy)]">{s.value}</p>
            <p className="text-xs text-[var(--color-slate)]">{s.label}</p>
          </div>
        ))}
      </div>

      {!error && errands.length === 0 && <p className="text-[var(--color-slate)]">No errands yet.</p>}

      <div className="space-y-3">
        {errands.map((errand) => (
          <div
            key={errand.id}
            className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm transition-shadow hover:shadow-md"
          >
            <div>
              <p className="font-medium text-[var(--color-navy)]">{errand.type}</p>
              <p className="text-sm text-[var(--color-slate)]">#{errand.id}</p>
            </div>
            <span className="rounded-full bg-[var(--color-amber)]/15 text-[var(--color-amber)] px-3 py-1 text-xs font-semibold">
              {errand.status}
            </span>
          </div>
        ))}
      </div>
    </main>
  );
}
