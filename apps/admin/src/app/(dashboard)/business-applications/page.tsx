"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

type Application = {
  id: string;
  name: string;
  phone: string;
  addressLabel: string | null;
  applicationStatus: "pending" | "approved" | "rejected";
  owner: { fullName: string | null; phone: string };
};

export default function BusinessApplicationsPage() {
  const supabase = createClient();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    try {
      const res = await fetch(`${API_URL}/businesses/applications?status=pending`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`API responded with ${res.status}`);
      setApplications(await res.json());
    } catch {
      setError(`Could not reach backend at ${API_URL}`);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(id: string, action: "approve" | "reject") {
    setActingId(id);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    await fetch(`${API_URL}/businesses/applications/${id}/${action}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    setActingId(null);
    await load();
  }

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

      {!loading && !error && applications.length === 0 && (
        <p className="text-[var(--color-slate)]">No pending applications.</p>
      )}

      <div className="space-y-2">
        {applications.map((app) => (
          <div
            key={app.id}
            className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm"
          >
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-navy)] font-bold text-[var(--color-amber)]">
              {app.name[0]?.toUpperCase()}
            </div>
            <div className="flex-1">
              <p className="font-medium text-[var(--color-navy)]">{app.name}</p>
              <p className="text-sm text-[var(--color-slate)]">
                {app.phone}
                {app.addressLabel ? ` · ${app.addressLabel}` : ""} · owner:{" "}
                {app.owner.fullName ?? app.owner.phone}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => act(app.id, "approve")}
                disabled={actingId === app.id}
                className="cursor-pointer rounded-lg bg-[var(--color-amber)] px-3 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Approve
              </button>
              <button
                onClick={() => act(app.id, "reject")}
                disabled={actingId === app.id}
                className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-[var(--color-slate)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
