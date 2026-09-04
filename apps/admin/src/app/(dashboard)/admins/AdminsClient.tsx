"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { Admin } from "./page";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

type LookupResult = { id: string; fullName: string | null; phone: string; role: string };

export function AdminsClient({
  initialAdmins,
  currentUserId,
  apiUrl,
}: {
  initialAdmins: Admin[];
  currentUserId: string | null;
  apiUrl: string;
}) {
  const supabase = createClient();
  const [admins, setAdmins] = useState(initialAdmins);
  const [showAddForm, setShowAddForm] = useState(false);
  const [localNumber, setLocalNumber] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<LookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [confirmingPromote, setConfirmingPromote] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [confirmingRevokeId, setConfirmingRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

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
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiUrl}/admins/lookup?phone=${COUNTRY_CODE}${localNumber}`, { headers });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? "No account found for this phone number.");
      }
      setFound(await res.json());
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSearching(false);
    }
  }

  async function promote() {
    if (!found) return;
    setPromoting(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiUrl}/admins`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ userId: found.id }),
      });
      if (!res.ok) throw new Error("Could not promote this account.");
      const admin: Admin = await res.json();
      setAdmins((prev) => [...prev, admin]);
      setFound(null);
      setLocalNumber("");
      setShowAddForm(false);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPromoting(false);
      setConfirmingPromote(false);
    }
  }

  async function revoke(id: string) {
    setRevokingId(id);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiUrl}/admins/${id}`, { method: "DELETE", headers });
      if (res.ok) setAdmins((prev) => prev.filter((a) => a.id !== id));
    } finally {
      setRevokingId(null);
      setConfirmingRevokeId(null);
    }
  }

  return (
    <div className="space-y-8">
      {showAddForm ? (
        <section
          className="rounded-2xl border border-white/10 bg-white/5 p-6"
          style={{ animation: "runnr-fade-in 0.15s ease-out" }}
        >
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-semibold text-white">Add an admin</h2>
            <button
              onClick={() => {
                setShowAddForm(false);
                setLocalNumber("");
                setFound(null);
                setLookupError(null);
              }}
              aria-label="Close"
              className="cursor-pointer rounded-lg p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <p className="mb-4 text-sm text-white/60">
            They need to have opened the app and verified this phone number at least once.
          </p>

          <form onSubmit={search} className="flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 items-center rounded-xl border border-white/15 bg-white/8 px-4 py-3">
              <span className="mr-3 font-bold text-white">{COUNTRY_CODE}</span>
              <div className="mr-3 h-5 w-px bg-white/20" />
              <input
                className="w-full bg-transparent text-white outline-none"
                inputMode="numeric"
                autoFocus
                placeholder="9XXXXXXXX"
                maxLength={LOCAL_NUMBER_LENGTH}
                value={localNumber}
                onChange={(e) => {
                  setLocalNumber(e.target.value.replace(/\D/g, "").slice(0, LOCAL_NUMBER_LENGTH));
                  setFound(null);
                  setLookupError(null);
                }}
              />
            </div>
            <button
              type="submit"
              disabled={searching || localNumber.length < LOCAL_NUMBER_LENGTH}
              className="flex cursor-pointer items-center justify-center rounded-xl bg-[var(--color-amber)] px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {searching ? <Dots variant="onAmber" /> : "Find"}
            </button>
          </form>

          {lookupError && <p className="mt-3 text-sm text-[var(--color-danger)]">{lookupError}</p>}

          {found && (
            <div
              className="mt-4 flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
              style={{ animation: "runnr-fade-in 0.15s ease-out" }}
            >
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-amber)] font-bold text-[var(--color-navy)]">
                {(found.fullName ?? found.phone)[0]?.toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{found.fullName ?? "Unnamed"}</p>
                <p className="truncate text-sm text-white/60">{found.phone}</p>
              </div>
              {found.role === "admin" ? (
                <span className="flex-shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/60">
                  Already an admin
                </span>
              ) : (
                <button
                  onClick={() => setConfirmingPromote(true)}
                  className="flex-shrink-0 cursor-pointer rounded-lg bg-[var(--color-amber)] px-3 py-1.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Promote to Admin
                </button>
              )}
            </div>
          )}
        </section>
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/20 px-5 py-3 font-medium text-white/70 transition-colors hover:border-[var(--color-amber)]/50 hover:bg-white/5 hover:text-white"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Add an admin
        </button>
      )}

      <section>
        <h2 className="mb-3 font-semibold text-white">Current admins ({admins.length})</h2>
        <div className="space-y-3">
          {admins.map((admin) => {
            const isSelf = admin.id === currentUserId;
            const busy = revokingId === admin.id;
            return (
              <div
                key={admin.id}
                className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition-colors hover:bg-white/[0.08]"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-amber)] font-bold text-[var(--color-navy)]">
                  {(admin.fullName ?? admin.phone)[0]?.toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-white">
                    {admin.fullName ?? "Unnamed"}
                    {isSelf && <span className="ml-2 text-xs font-normal text-white/40">(you)</span>}
                  </p>
                  <p className="truncate text-sm text-white/60">{admin.phone}</p>
                </div>
                {!isSelf &&
                  (busy ? (
                    <div className="flex w-[80px] flex-shrink-0 items-center justify-center">
                      <Dots variant="onDark" />
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmingRevokeId(admin.id)}
                      className="flex-shrink-0 cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:border-[var(--color-danger)]/40 hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)]"
                    >
                      Revoke
                    </button>
                  ))}
              </div>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={confirmingPromote}
        title="Promote to admin?"
        message={`${found?.fullName ?? found?.phone} will get full access to this dashboard.`}
        confirmLabel="Promote"
        loading={promoting}
        onConfirm={promote}
        onCancel={() => setConfirmingPromote(false)}
      />

      <ConfirmDialog
        open={confirmingRevokeId != null}
        title="Revoke admin access?"
        message="They'll immediately lose access to this dashboard."
        confirmLabel="Revoke"
        danger
        loading={revokingId != null}
        onConfirm={() => confirmingRevokeId && revoke(confirmingRevokeId)}
        onCancel={() => setConfirmingRevokeId(null)}
      />
    </div>
  );
}
