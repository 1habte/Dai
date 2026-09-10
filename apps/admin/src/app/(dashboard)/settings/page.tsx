import { createClient } from "@/lib/supabase/server";
import { SettingsClient } from "./SettingsClient";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

async function getProfile(): Promise<{ fullName: string; phone: string; photoUrl: string | null } | null> {
  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${session?.access_token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export default async function SettingsPage() {
  const profile = await getProfile();

  return (
    <main className="p-8 max-w-2xl mx-auto w-full">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-white/60">Manage your admin account</p>
      </header>

      {profile ? (
        <SettingsClient
          initialFullName={profile.fullName}
          initialPhone={profile.phone}
          initialPhotoUrl={profile.photoUrl}
          apiUrl={API_URL}
        />
      ) : (
        <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 text-amber-200 px-4 py-3 text-sm">
          Could not reach backend at {API_URL}. Start it with <code>npm run dev:backend</code>.
        </div>
      )}
    </main>
  );
}
