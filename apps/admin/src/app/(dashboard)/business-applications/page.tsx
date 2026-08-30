import { createClient } from "@/lib/supabase/server";
import { BusinessApplicationsList, type Application } from "./BusinessApplicationsList";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

async function getApplications(): Promise<{ applications: Application[]; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${API_URL}/businesses/applications?status=pending`, {
      headers: { Authorization: `Bearer ${session?.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`API responded with ${res.status}`);
    return { applications: await res.json() };
  } catch {
    return { applications: [], error: `Could not reach backend at ${API_URL}` };
  }
}

export default async function BusinessApplicationsPage() {
  const { applications, error } = await getApplications();

  return (
    <main className="p-8 max-w-4xl mx-auto w-full">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-[var(--color-navy)]">Business Applications</h1>
        <p className="text-[var(--color-slate)]">Pending applications awaiting review</p>
      </header>

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 mb-6 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      )}

      <BusinessApplicationsList initialApplications={applications} apiUrl={API_URL} />
    </main>
  );
}
