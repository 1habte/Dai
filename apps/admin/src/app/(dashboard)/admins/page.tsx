import { createClient } from "@/lib/supabase/server";
import { AdminsClient } from "./AdminsClient";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export type Admin = {
  id: string;
  fullName: string | null;
  phone: string;
  createdAt: string;
  pending: boolean;
};

async function getData(): Promise<{ admins: Admin[]; currentUserId: string | null; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const headers = { Authorization: `Bearer ${session?.access_token}` };

    const [adminsRes, meRes] = await Promise.all([
      fetch(`${API_URL}/admins`, { headers, cache: "no-store" }),
      fetch(`${API_URL}/auth/me`, { headers, cache: "no-store" }),
    ]);
    if (!adminsRes.ok) throw new Error(`API responded with ${adminsRes.status}`);

    const admins = await adminsRes.json();
    const me = meRes.ok ? await meRes.json() : null;
    return { admins, currentUserId: me?.id ?? null };
  } catch {
    return { admins: [], currentUserId: null, error: `Could not reach backend at ${API_URL}` };
  }
}

export default async function AdminsPage() {
  const { admins, currentUserId, error } = await getData();

  return (
    <main className="p-8 max-w-3xl mx-auto w-full">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-white">Admins</h1>
        <p className="text-white/60">Who has access to this dashboard</p>
      </header>

      {error ? (
        <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 px-4 py-3 text-sm">
          {error}. Start the backend with <code>npm run dev:backend</code>.
        </div>
      ) : (
        <AdminsClient initialAdmins={admins} currentUserId={currentUserId} apiUrl={API_URL} />
      )}
    </main>
  );
}
