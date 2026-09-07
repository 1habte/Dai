"use client";

import { useMemo, useState } from "react";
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
  _count: { products: number };
};

const STATUS_BADGE: Record<Application["applicationStatus"], string> = {
  pending: "bg-amber-500/15 text-amber-300",
  approved: "bg-emerald-500/15 text-emerald-400",
  rejected: "bg-[var(--color-danger)]/15 text-[var(--color-danger)]",
};

type FilterKey = "all" | "pending" | "approved" | "rejected";
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

type Action = "approve" | "reject";

export function BusinessApplicationsList({
  initialApplications,
  apiUrl,
}: {
  initialApplications: Application[];
  apiUrl: string;
}) {
  const supabase = createClient();
  const [applications, setApplications] = useState(initialApplications);
  const [filter, setFilter] = useState<FilterKey>("pending");
  const [query, setQuery] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ id: string; action: Action } | null>(null);

  const filtered = useMemo(() => {
    const byStatus = filter === "all" ? applications : applications.filter((a) => a.applicationStatus === filter);
    const q = query.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.phone.includes(q) ||
        (a.owner.fullName ?? "").toLowerCase().includes(q) ||
        a.owner.phone.includes(q),
    );
  }, [applications, filter, query]);

  async function act(id: string, action: Action) {
    setActingId(id);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${apiUrl}/businesses/applications/${id}/${action}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
    if (res.ok) {
      const updated = await res.json();
      setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, ...updated } : a)));
    }
    setActingId(null);
    setConfirming(null);
  }

  const confirmingApp = confirming ? applications.find((a) => a.id === confirming.id) : null;
  const isRevoke = confirming?.action === "reject" && confirmingApp?.applicationStatus === "approved";

  return (
    <>
      <div className="mb-4 flex items-center rounded-xl border border-white/15 bg-white/8 px-4 py-2.5">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="mr-3 h-4 w-4 flex-shrink-0 text-white/40">
          <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.34-4.34M18.5 10.5a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by business name, owner, or phone"
          className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/40"
        />
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              filter === f.key ? "bg-[var(--color-amber)] text-white" : "bg-white/5 text-white/60 hover:bg-white/10"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-white/60">No businesses in this view.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => {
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
                {app.applicationStatus === "approved" && (
                  <span className="flex-shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/70">
                    {app._count.products} {app._count.products === 1 ? "product" : "products"}
                  </span>
                )}
                <span
                  className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${STATUS_BADGE[app.applicationStatus]}`}
                >
                  {app.applicationStatus}
                </span>
                <div className="flex flex-shrink-0 items-center gap-2 self-end sm:self-auto">
                  {busy ? (
                    <div className="flex w-[90px] items-center justify-center py-1.5">
                      <Dots variant="onDark" />
                    </div>
                  ) : app.applicationStatus === "pending" ? (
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
                  ) : app.applicationStatus === "approved" ? (
                    <button
                      onClick={() => setConfirming({ id: app.id, action: "reject" })}
                      className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:border-[var(--color-danger)]/40 hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)]"
                    >
                      Deactivate
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirming({ id: app.id, action: "approve" })}
                      className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5"
                    >
                      Reconsider
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirming != null}
        title={
          confirming?.action === "approve"
            ? "Approve this business?"
            : isRevoke
              ? "Deactivate this business?"
              : "Reject this application?"
        }
        message={
          confirming?.action === "approve"
            ? "Their catalog becomes orderable from the customer app immediately."
            : isRevoke
              ? "Their catalog is immediately removed from the customer app."
              : "This can't be undone — they'd need to re-apply."
        }
        confirmLabel={confirming?.action === "approve" ? "Approve" : isRevoke ? "Deactivate" : "Reject"}
        danger={confirming?.action === "reject"}
        loading={actingId === confirming?.id}
        onConfirm={() => confirming && act(confirming.id, confirming.action)}
        onCancel={() => setConfirming(null)}
      />
    </>
  );
}
