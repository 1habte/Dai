"use client";

import { Dots } from "./Dots";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  loading = false,
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6 backdrop-blur-sm"
      style={{ animation: "runnr-fade-in 0.15s ease-out" }}
      onClick={() => !loading && onCancel()}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-[var(--color-navy-light)] p-6 text-center shadow-2xl"
        style={{ animation: "runnr-modal-in 0.18s ease-out" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
            danger ? "bg-[var(--color-danger)]/15" : "bg-[var(--color-amber)]/15"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke={danger ? "var(--color-danger)" : "var(--color-amber)"}
            strokeWidth={1.8}
            className="h-6 w-6"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m0 3.75h.008v.008H12v-.008ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
          </svg>
        </div>
        <h2 className="mb-1 text-lg font-bold text-white">{title}</h2>
        <p className="mb-6 text-sm text-white/60">{message}</p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 cursor-pointer rounded-lg border border-white/15 py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 ${
              danger ? "bg-[var(--color-danger)]" : "bg-[var(--color-amber)]"
            }`}
          >
            {loading ? <Dots variant={danger ? "onDark" : "onAmber"} /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
