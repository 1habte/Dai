"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { Admin } from "./page";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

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
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [confirmingInvite, setConfirmingInvite] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [confirmingRevokeId, setConfirmingRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const newPhone = COUNTRY_CODE + localNumber;

  async function authHeaders() {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return { Authorization: `Bearer ${session?.access_token}` };
  }

  function closeAddForm() {
    setShowAddForm(false);
    setLocalNumber("");
    setInviteError(null);
  }

  async function invite() {
    setInviting(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${apiUrl}/admins`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ phone: newPhone }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? "Could not add this admin.");
      }
      const admin: Admin = await res.json();
      setAdmins((prev) => [...prev, admin]);
      closeAddForm();
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setInviting(false);
      setConfirmingInvite(false);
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
              onClick={closeAddForm}
              aria-label="Close"
              className="cursor-pointer rounded-lg p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <p className="mb-4 text-sm text-white/60">
            If they haven&apos;t signed in yet, they&apos;ll become an admin automatically the moment they do.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (localNumber.length < LOCAL_NUMBER_LENGTH) return;
              setInviteError(null);
              setConfirmingInvite(true);
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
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
                  setInviteError(null);
                }}
              />
            </div>
            <button
              type="submit"
              disabled={localNumber.length < LOCAL_NUMBER_LENGTH}
              className="flex cursor-pointer items-center justify-center rounded-xl bg-[var(--color-amber)] px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save
            </button>
          </form>

          {inviteError && <p className="mt-3 text-sm text-[var(--color-danger)]">{inviteError}</p>}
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
                <div
                  className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full font-bold ${
                    admin.pending ? "bg-white/10 text-white/50" : "bg-[var(--color-amber)] text-[var(--color-navy)]"
                  }`}
                >
                  {(admin.fullName ?? admin.phone)[0]?.toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-white">
                    {admin.fullName ?? admin.phone}
                    {isSelf && <span className="ml-2 text-xs font-normal text-white/40">(you)</span>}
                  </p>
                  {admin.pending ? (
                    <p className="truncate text-sm text-white/40">Pending — hasn&apos;t signed in yet</p>
                  ) : (
                    <p className="truncate text-sm text-white/60">{admin.phone}</p>
                  )}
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
                      {admin.pending ? "Cancel" : "Revoke"}
                    </button>
                  ))}
              </div>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={confirmingInvite}
        title="Add this admin?"
        message={`${newPhone} will get full access to this dashboard.`}
        confirmLabel="Add"
        loading={inviting}
        onConfirm={invite}
        onCancel={() => setConfirmingInvite(false)}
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
