"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

type Customer = {
  id: string;
  fullName: string | null;
  phone: string;
  email: string | null;
  role: string;
  walletBalanceEtb: string;
  createdAt: string;
  suspendedAt: string | null;
};

type ErrandRow = {
  id: string;
  type: string;
  status: string;
  createdAt: string;
  baseSourcingFeeEtb: string;
  distanceFeeEtb: string;
  serviceFeeEtb: string;
};

type ErrandDetail = ErrandRow & {
  maxBudgetEtb: string | null;
  inputs: { kind: string; content: string }[];
  stops: { order: number; type: string; label: string | null }[];
  runner: { user: { fullName: string | null; phone: string } } | null;
  business: { name: string } | null;
};

const STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  escrow_held: "Payment Held",
  runner_assigned: "Envoy Assigned",
  sourcing: "Sourcing",
  awaiting_customer_approval: "Awaiting Approval",
  purchased: "Purchased",
  en_route: "On The Way",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Disputed",
};

const TYPE_LABELS: Record<string, string> = {
  custom_procurement: "Find & Buy",
  forgotten_essentials: "Forgotten Item",
  parcel_transport: "Parcel",
  document_service: "Print / Copy",
  queue_holding: "Queue Holding",
  service_dropoff: "Service Drop-off",
  multi_stop: "Multi-Stop",
  business_order: "Shop Order",
};

const STOP_TYPE_LABELS: Record<string, string> = {
  pickup: "Pickup",
  dropoff: "Drop-off",
  service_location: "Location",
};

function statusColorClasses(status: string): string {
  if (status === "cancelled" || status === "disputed") return "bg-red-500/15 text-red-400";
  if (status === "delivered" || status === "completed") return "bg-emerald-500/15 text-emerald-400";
  return "bg-[var(--color-amber)]/15 text-[var(--color-amber)]";
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function CustomersClient({ apiUrl }: { apiUrl: string }) {
  const supabase = createClient();
  const [localNumber, setLocalNumber] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<Customer | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [confirmingAction, setConfirmingAction] = useState<"suspend" | "reactivate" | null>(null);
  const [acting, setActing] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState<ErrandRow[] | null>(null);

  const [expandedErrandId, setExpandedErrandId] = useState<string | null>(null);
  const [errandDetails, setErrandDetails] = useState<Record<string, ErrandDetail>>({});
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);

  async function authHeaders() {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return { Authorization: `Bearer ${session?.access_token}` };
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (localNumber.length < LOCAL_NUMBER_LENGTH) return;
    setSearching(true);
    setLookupError(null);
    setFound(null);
    setHistory(null);
    setHistoryOpen(false);
    setExpandedErrandId(null);
    setErrandDetails({});
    try {
      const headers = await authHeaders();
      const res = await fetch(
        `${apiUrl}/customers/lookup?phone=${encodeURIComponent(COUNTRY_CODE + localNumber)}`,
        { headers },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? `Search failed (HTTP ${res.status}).`);
      }
      setFound(await res.json());
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSearching(false);
    }
  }

  async function toggleHistory() {
    if (historyOpen) {
      setHistoryOpen(false);
      return;
    }
    setHistoryOpen(true);
    if (!found || history) return;
    setHistoryLoading(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiUrl}/customers/${found.id}/errands`, { headers });
      if (res.ok) setHistory(await res.json());
    } finally {
      setHistoryLoading(false);
    }
  }

  async function toggleErrandDetail(id: string) {
    if (expandedErrandId === id) {
      setExpandedErrandId(null);
      return;
    }
    setExpandedErrandId(id);
    if (errandDetails[id]) return;
    setDetailLoadingId(id);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiUrl}/errands/${id}`, { headers });
      if (res.ok) {
        const detail = await res.json();
        setErrandDetails((prev) => ({ ...prev, [id]: detail }));
      }
    } finally {
      setDetailLoadingId(null);
    }
  }

  async function confirmAction() {
    if (!found || !confirmingAction) return;
    setActing(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiUrl}/customers/${found.id}/${confirmingAction}`, {
        method: "PATCH",
        headers,
      });
      if (res.ok) setFound(await res.json());
    } finally {
      setActing(false);
      setConfirmingAction(null);
    }
  }

  const isSuspended = found?.suspendedAt != null;

  function closeCustomer() {
    setFound(null);
    setHistory(null);
    setHistoryOpen(false);
    setLookupError(null);
    setLocalNumber("");
    setExpandedErrandId(null);
    setErrandDetails({});
  }

  return (
    <div className="space-y-6">
      <form onSubmit={search} className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-1 items-center rounded-xl border border-white/15 bg-white/8 px-4 py-3">
          <span className="mr-3 font-bold text-white">{COUNTRY_CODE}</span>
          <div className="mr-3 h-5 w-px bg-white/20" />
          <input
            className="w-full bg-transparent text-white outline-none"
            inputMode="numeric"
            autoFocus
            maxLength={LOCAL_NUMBER_LENGTH}
            value={localNumber}
            onChange={(e) => {
              setLocalNumber(e.target.value.replace(/\D/g, "").slice(0, LOCAL_NUMBER_LENGTH));
              setLookupError(null);
            }}
          />
        </div>
        <button
          type="submit"
          disabled={searching || localNumber.length < LOCAL_NUMBER_LENGTH}
          className="flex cursor-pointer items-center justify-center rounded-xl bg-[var(--color-amber)] px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {searching ? <Dots variant="onAmber" /> : "Search"}
        </button>
      </form>

      {lookupError && <p className="text-sm text-[var(--color-danger)]">{lookupError}</p>}

      {found && (
        <div
          className="rounded-2xl border border-white/10 bg-white/5 p-6"
          style={{ animation: "runnr-fade-in 0.15s ease-out" }}
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-amber)] font-bold text-[var(--color-navy)]">
              {(found.fullName ?? found.phone)[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-white">{found.fullName ?? "Unnamed"}</p>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold capitalize text-white/70">
                  {found.role}
                </span>
                {isSuspended && (
                  <span className="rounded-full bg-[var(--color-danger)]/15 px-2.5 py-0.5 text-xs font-semibold text-[var(--color-danger)]">
                    Suspended
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-white/60">{found.phone}</p>
              <p className="mt-2 text-xs text-white/40">
                Joined {formatDate(found.createdAt)} · Wallet {Number(found.walletBalanceEtb).toLocaleString()} ETB
              </p>
            </div>
            <button
              onClick={closeCustomer}
              aria-label="Close"
              className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg text-white/40 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
            <button
              onClick={toggleHistory}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5"
            >
              {historyOpen ? "Hide order history" : "View order history"}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                className={`h-3.5 w-3.5 transition-transform ${historyOpen ? "rotate-180" : ""}`}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {found.role === "admin" ? (
              <span className="rounded-lg px-3 py-1.5 text-sm text-white/40">
                Revoke admin access first to suspend
              </span>
            ) : acting ? (
              <div className="flex w-[110px] items-center justify-center py-1.5">
                <Dots variant="onDark" />
              </div>
            ) : isSuspended ? (
              <button
                onClick={() => setConfirmingAction("reactivate")}
                className="cursor-pointer rounded-lg bg-[var(--color-amber)] px-3 py-1.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Reactivate account
              </button>
            ) : (
              <button
                onClick={() => setConfirmingAction("suspend")}
                className="cursor-pointer rounded-lg bg-[var(--color-danger)] px-3 py-1.5 text-sm font-semibold text-white shadow-sm shadow-[var(--color-danger)]/30 transition-opacity hover:opacity-90"
              >
                Suspend account
              </button>
            )}
          </div>

          {historyOpen && (
            <div className="mt-4 border-t border-white/10 pt-4">
              {historyLoading ? (
                <div className="flex justify-center py-4">
                  <Dots variant="onDark" />
                </div>
              ) : !history || history.length === 0 ? (
                <p className="text-sm text-white/50">No orders yet.</p>
              ) : (
                <div className="space-y-2">
                  {history.map((e) => {
                    const expanded = expandedErrandId === e.id;
                    const detail = errandDetails[e.id];
                    return (
                      <div key={e.id} className="rounded-lg bg-white/5">
                        <button
                          onClick={() => toggleErrandDetail(e.id)}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-white/80">{TYPE_LABELS[e.type] ?? e.type}</p>
                            <p className="text-xs text-white/40">{formatDate(e.createdAt)}</p>
                          </div>
                          <div className="flex flex-shrink-0 items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusColorClasses(e.status)}`}
                            >
                              {STATUS_LABELS[e.status] ?? e.status}
                            </span>
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={1.8}
                              className={`h-3.5 w-3.5 text-white/40 transition-transform ${expanded ? "rotate-180" : ""}`}
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
                            </svg>
                          </div>
                        </button>

                        {expanded && (
                          <div className="space-y-3 border-t border-white/10 px-3 py-3">
                            {detailLoadingId === e.id ? (
                              <div className="flex justify-center py-2">
                                <Dots variant="onDark" />
                              </div>
                            ) : !detail ? (
                              <p className="text-sm text-white/40">Couldn't load this order.</p>
                            ) : (
                              <>
                                {detail.business && (
                                  <p className="text-xs text-white/50">
                                    Business: <span className="text-white/80">{detail.business.name}</span>
                                  </p>
                                )}
                                {detail.runner && (
                                  <p className="text-xs text-white/50">
                                    Runner:{" "}
                                    <span className="text-white/80">
                                      {detail.runner.user.fullName ?? detail.runner.user.phone}
                                    </span>
                                  </p>
                                )}
                                {detail.inputs[0]?.content && (
                                  <p className="text-sm text-white/80">{detail.inputs[0].content}</p>
                                )}
                                {detail.stops.length > 0 && (
                                  <div className="space-y-1">
                                    {detail.stops
                                      .slice()
                                      .sort((a, b) => a.order - b.order)
                                      .map((s, i) => (
                                        <p key={i} className="text-xs text-white/60">
                                          <span className="font-semibold text-white/40">
                                            {STOP_TYPE_LABELS[s.type] ?? s.type}:
                                          </span>{" "}
                                          {s.label ?? "—"}
                                        </p>
                                      ))}
                                  </div>
                                )}
                                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs text-white/50">
                                  <span>Base fee</span>
                                  <span>{Number(detail.baseSourcingFeeEtb).toLocaleString()} ETB</span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-white/50">
                                  <span>Distance fee</span>
                                  <span>{Number(detail.distanceFeeEtb).toLocaleString()} ETB</span>
                                </div>
                                {Number(detail.serviceFeeEtb) > 0 && (
                                  <div className="flex items-center justify-between text-xs text-white/50">
                                    <span>Service fee</span>
                                    <span>{Number(detail.serviceFeeEtb).toLocaleString()} ETB</span>
                                  </div>
                                )}
                                {detail.maxBudgetEtb && (
                                  <div className="border-t border-white/10 pt-2 text-xs text-white/50">
                                    <span className="block font-semibold text-white/40">Budget / price list</span>
                                    <span className="whitespace-pre-line">{detail.maxBudgetEtb}</span>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmingAction != null}
        title={confirmingAction === "suspend" ? "Suspend this account?" : "Reactivate this account?"}
        message={
          confirmingAction === "suspend"
            ? "They immediately lose access to every part of the app until reactivated."
            : "They'll regain access to the app immediately."
        }
        confirmLabel={confirmingAction === "suspend" ? "Suspend" : "Reactivate"}
        danger={confirmingAction === "suspend"}
        loading={acting}
        onConfirm={confirmAction}
        onCancel={() => setConfirmingAction(null)}
      />
    </div>
  );
}
