"use client";

import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export type Application = {
  id: string;
  vehicleType: string;
  applicationStatus: "pending" | "approved" | "rejected";
  user: { fullName: string | null; phone: string };
};

const VEHICLE_LABELS: Record<string, string> = {
  motorbike: "Motorbike",
  bicycle: "Bicycle",
  on_foot: "On Foot",
  car: "Car",
};

const VEHICLE_COLORS: Record<string, string> = {
  motorbike: "bg-[var(--color-amber)]/15 text-[var(--color-amber)]",
  bicycle: "bg-emerald-500/15 text-emerald-400",
  on_foot: "bg-white/10 text-white/70",
  car: "bg-sky-500/15 text-sky-400",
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
  const [confirming, setConfirming] = useState<{ id: string; action: "approve" | "reject" } | null>(null);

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
    setConfirming(null);
  }

  if (applications.length === 0) {
    return <p className="text-white/60">No pending applications.</p>;
  }

  return (
    <>
      <div className="space-y-3">
        {applications.map((app) => {
          const busy = actingId === app.id;
          return (
            <div
              key={app.id}
              className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition-colors hover:bg-white/[0.08]"
            >
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-amber)] font-bold text-[var(--color-navy)]">
                {(app.user.fullName ?? app.user.phone)[0]?.toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{app.user.fullName ?? "Unnamed"}</p>
                <p className="truncate text-sm text-white/60">{app.user.phone}</p>
              </div>
              <span
                className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  VEHICLE_COLORS[app.vehicleType] ?? "bg-white/10 text-white/70"
                }`}
              >
                {VEHICLE_LABELS[app.vehicleType] ?? app.vehicleType}
              </span>
              <div className="flex flex-shrink-0 items-center gap-2">
                {busy ? (
                  <div className="flex w-[100px] items-center justify-center py-1.5 sm:w-[158px]">
                    <Dots variant="onDark" />
                  </div>
                ) : (
                  <>
                    <button
                      onClick={() => setConfirming({ id: app.id, action: "approve" })}
                      className="cursor-pointer rounded-lg bg-[var(--color-amber)] px-3 py-1.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => setConfirming({ id: app.id, action: "reject" })}
                      className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5"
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

      <ConfirmDialog
        open={confirming != null}
        title={confirming?.action === "approve" ? "Approve this runner?" : "Reject this application?"}
        message={
          confirming?.action === "approve"
            ? "They'll be able to accept errands immediately."
            : "This can't be undone — they'd need to re-apply."
        }
        confirmLabel={confirming?.action === "approve" ? "Approve" : "Reject"}
        danger={confirming?.action === "reject"}
        loading={actingId === confirming?.id}
        onConfirm={() => confirming && act(confirming.id, confirming.action)}
        onCancel={() => setConfirming(null)}
      />
    </>
  );
}
