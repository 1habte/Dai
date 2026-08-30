"use client";

import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";

export type Application = {
  id: string;
  vehicleType: string;
  applicationStatus: "pending" | "approved" | "rejected";
  user: { fullName: string | null; phone: string };
};

export function RunnersList({
  initialApplications,
  apiUrl,
}: {
  initialApplications: Application[];
  apiUrl: string;
}) {
  const supabase = createClient();
  const [applications, setApplications] = useState(initialApplications);
  const [actingId, setActingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${apiUrl}/runners/applications?status=pending`, {
      headers: { Authorization: `Bearer ${session?.access_token}` },
      cache: "no-store",
    });
    if (res.ok) setApplications(await res.json());
  }, [apiUrl, supabase]);

  async function act(id: string, action: "approve" | "reject") {
    setActingId(id);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    await fetch(`${apiUrl}/runners/applications/${id}/${action}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    await reload();
    setActingId(null);
  }

  if (applications.length === 0) {
    return <p className="text-[var(--color-slate)]">No pending applications.</p>;
  }

  return (
    <div className="space-y-3">
      {applications.map((app) => {
        const busy = actingId === app.id;
        return (
          <div
            key={app.id}
            className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-navy)] font-bold text-[var(--color-amber)]">
              {(app.user.fullName ?? app.user.phone)[0]?.toUpperCase()}
            </div>
            <div className="flex-1">
              <p className="font-medium text-[var(--color-navy)]">{app.user.fullName ?? "Unnamed"}</p>
              <p className="text-sm text-[var(--color-slate)]">{app.user.phone}</p>
            </div>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-[var(--color-slate)]">
              {app.vehicleType}
            </span>
            <div className="flex items-center gap-2">
              {busy ? (
                <div className="flex w-[158px] items-center justify-center py-1.5">
                  <Dots />
                </div>
              ) : (
                <>
                  <button
                    onClick={() => act(app.id, "approve")}
                    className="cursor-pointer rounded-lg bg-[var(--color-amber)] px-3 py-1.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => act(app.id, "reject")}
                    className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-[var(--color-slate)] transition-colors hover:bg-gray-50"
                  >
                    Reject
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
