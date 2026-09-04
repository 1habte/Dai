"use client";

import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export type Application = {
  id: string;
  name: string;
  phone: string;
  description: string | null;
  addressLabel: string | null;
  applicationStatus: "pending" | "approved" | "rejected";
  owner: { fullName: string | null; phone: string };
};

export function BusinessApplicationsList({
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
    const res = await fetch(`${apiUrl}/businesses/applications?status=pending`, {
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
    await fetch(`${apiUrl}/businesses/applications/${id}/${action}`, {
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
              className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition-colors hover:bg-white/[0.08] sm:flex-row sm:items-center"
            >
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--color-amber)]/15 text-[var(--color-amber)]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 9.75 12 3l9 6.75V21a.75.75 0 0 1-.75.75H15v-6h-6v6H3.75A.75.75 0 0 1 3 21V9.75Z"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{app.name}</p>
                {app.description && (
                  <p className="mt-0.5 line-clamp-1 text-sm text-white/50">{app.description}</p>
                )}
                <p className="mt-0.5 truncate text-sm text-white/60">
                  {app.phone}
                  {app.addressLabel ? ` · ${app.addressLabel}` : ""} · owner:{" "}
                  {app.owner.fullName ?? app.owner.phone}
                </p>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2 self-end sm:self-auto">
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
        title={confirming?.action === "approve" ? "Approve this business?" : "Reject this application?"}
        message={
          confirming?.action === "approve"
            ? "Their catalog becomes orderable from the customer app immediately."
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
