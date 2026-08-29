import type { Errand } from "@runnr/types";
import { createClient } from "@/lib/supabase/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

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

export default async function DispatchDashboard() {
  const { errands, error } = await getErrands();

  return (
    <main className="flex-1 p-8 max-w-5xl mx-auto w-full">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-[var(--color-navy)]">
          Runnr Dispatch
        </h1>
        <p className="text-[var(--color-slate)]">
          On-Demand Errands &amp; Delivery &mdash; live errand queue
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 mb-6 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      )}

      {!error && errands.length === 0 && (
        <p className="text-[var(--color-slate)]">No errands yet.</p>
      )}

      <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200">
        {errands.map((errand) => (
          <li key={errand.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="font-medium text-[var(--color-navy)]">{errand.type}</p>
              <p className="text-sm text-[var(--color-slate)]">#{errand.id}</p>
            </div>
            <span className="rounded-full bg-[var(--color-amber)]/15 text-[var(--color-amber)] px-3 py-1 text-xs font-semibold">
              {errand.status}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
