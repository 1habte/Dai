"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export type Application = {
  id: string;
  vehicleType: string;
  applicationStatus: "pending" | "approved" | "rejected";
  isOnline: boolean;
  rating: number;
  ratingCount: number;
  floatBalanceEtb: string;
  user: { fullName: string | null; phone: string; email: string | null; createdAt: string };
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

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

export function RunnersList({
  initialApplications,
  apiUrl,
}: {
  initialApplications: Application[];
  apiUrl: string;
}) {
  const supabase = createClient();
  const [applications, setApplications] = useState(initialApplications);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ id: string; action: Action } | null>(null);

  const filtered = useMemo(() => {
    const byStatus = filter === "all" ? applications : applications.filter((a) => a.applicationStatus === filter);
    const q = query.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter(
      (a) => (a.user.fullName ?? "").toLowerCase().includes(q) || a.user.phone.includes(q),
    );
  }, [applications, filter, query]);

  async function act(id: string, action: Action) {
    setActingId(id);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const res = await fetch(`${apiUrl}/runners/applications/${id}/${action}`, {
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

  const confirmCopy: Record<Action, { title: string; message: string; label: string; danger: boolean }> = {
    approve: {
      title: "Approve this runner?",
      message: "They'll be able to accept errands immediately.",
      label: "Approve",
      danger: false,
    },
    reject: {
      title:
        confirming && applications.find((a) => a.id === confirming.id)?.applicationStatus === "approved"
          ? "Revoke this runner's access?"
          : "Reject this application?",
      message:
        confirming && applications.find((a) => a.id === confirming.id)?.applicationStatus === "approved"
          ? "They'll immediately lose the ability to accept new errands."
          : "This can't be undone — they'd need to re-apply.",
      label:
        confirming && applications.find((a) => a.id === confirming.id)?.applicationStatus === "approved"
          ? "Revoke"
          : "Reject",
      danger: true,
    },
  };

  return (
    <>
      <div className="mb-4 flex items-center rounded-xl border border-white/15 bg-white/8 px-4 py-2.5">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="mr-3 h-4 w-4 flex-shrink-0 text-white/40">
          <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.34-4.34M18.5 10.5a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or phone"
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
        <p className="text-white/60">No runners in this view.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => {
            const busy = actingId === app.id;
            return (
              <details
                key={app.id}
                className="group rounded-xl border border-white/10 bg-white/5 transition-colors open:bg-white/[0.08] hover:bg-white/[0.08]"
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-4 px-4 py-3">
                  <div className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-amber)] font-bold text-[var(--color-navy)]">
                    {(app.user.fullName ?? app.user.phone)[0]?.toUpperCase()}
                    {app.applicationStatus === "approved" && (
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--color-navy-light)] ${
                          app.isOnline ? "bg-emerald-400" : "bg-white/30"
                        }`}
                        title={app.isOnline ? "Online" : "Offline"}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">{app.user.fullName ?? "Unnamed"}</p>
                    <p className="truncate text-sm text-white/60">{app.user.phone}</p>
                  </div>
                  {app.applicationStatus === "approved" && (
                    <div className="flex flex-shrink-0 items-center gap-1 text-sm text-white/70">
                      <span>★</span>
                      <span>{app.rating.toFixed(1)}</span>
                      <span className="text-white/40">({app.ratingCount})</span>
                    </div>
                  )}
                  <span
                    className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      VEHICLE_COLORS[app.vehicleType] ?? "bg-white/10 text-white/70"
                    }`}
                  >
                    {VEHICLE_LABELS[app.vehicleType] ?? app.vehicleType}
                  </span>
                  <span
                    className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${STATUS_BADGE[app.applicationStatus]}`}
                  >
                    {app.applicationStatus}
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    className="h-4 w-4 flex-shrink-0 text-white/40 transition-transform group-open:rotate-180"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                  </svg>
                </summary>

                <div className="space-y-4 border-t border-white/10 px-4 py-3 text-sm">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-white/40">Runner ID</p>
                      <p className="truncate font-mono text-xs text-white/50">{app.id}</p>
                    </div>
                    <div>
                      <p className="text-xs text-white/40">Joined</p>
                      <p className="text-white/80">{formatDate(app.user.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-white/40">Email</p>
                      <p className="text-white/80">{app.user.email ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-white/40">Vehicle</p>
                      <p className="text-white/80">{VEHICLE_LABELS[app.vehicleType] ?? app.vehicleType}</p>
                    </div>
                    <div>
                      <p className="text-xs text-white/40">Rating</p>
                      <p className="text-white/80">
                        {app.rating.toFixed(1)} ({app.ratingCount})
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-white/40">Float Balance</p>
                      <p className="font-semibold text-[var(--color-amber)]">
                        {Number(app.floatBalanceEtb).toLocaleString()} ETB
                      </p>
                    </div>
                    {app.applicationStatus === "approved" && (
                      <div>
                        <p className="text-xs text-white/40">Online</p>
                        <p className="text-white/80">{app.isOnline ? "Yes" : "No"}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 border-t border-white/10 pt-3">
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
                        Revoke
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
              </details>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirming != null}
        title={confirming ? confirmCopy[confirming.action].title : ""}
        message={confirming ? confirmCopy[confirming.action].message : ""}
        confirmLabel={confirming ? confirmCopy[confirming.action].label : ""}
        danger={confirming ? confirmCopy[confirming.action].danger : false}
        loading={actingId === confirming?.id}
        onConfirm={() => confirming && act(confirming.id, confirming.action)}
        onCancel={() => setConfirming(null)}
      />
    </>
  );
}
