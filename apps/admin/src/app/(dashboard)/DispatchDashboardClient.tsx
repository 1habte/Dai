"use client";

import { useEffect, useRef, useState } from "react";
import type { Errand } from "./page";
import { DispatchList } from "./DispatchList";

const ACTIVE_STATUSES = new Set(["runner_assigned", "sourcing", "purchased", "en_route"]);
const DONE_STATUSES = new Set(["delivered", "completed"]);
const ISSUE_STATUSES = new Set(["cancelled", "disputed"]);

type RangeKey = "today" | "7d" | "30d" | "6m" | "all" | "custom";

const PRESETS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "6m", label: "Last 6 months" },
  { key: "all", label: "All time" },
];

// Midnight local time, not "24 hours ago" — so "Today" actually means
// today's calendar date rather than a rolling window that excludes an
// errand placed first thing this morning.
// YYYY-MM-DD in local time (not toISOString, which shifts to UTC and can
// land on the wrong day) — used as the date <input>'s max, since this
// dashboard only ever looks at what already happened, never the future.
function todayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function rangeStart(key: RangeKey): Date | null {
  const now = new Date();
  if (key === "today") return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (key === "7d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return d;
  }
  if (key === "30d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    return d;
  }
  if (key === "6m") {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 6);
    return d;
  }
  return null;
}

export function DispatchDashboardClient({
  errands,
  onlineRunners,
}: {
  errands: Errand[];
  onlineRunners: number;
}) {
  const [range, setRange] = useState<RangeKey>("all");
  // Applied only once "Apply" is clicked — the two date inputs get their own
  // draft state below so typing/picking a date doesn't re-filter the page
  // (and the dashboard doesn't briefly show a nonsense range) until the
  // custom range is actually complete and confirmed.
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  // Swaps the dropdown's contents to just the from/to fields + Apply,
  // hiding the preset list rather than showing both at once.
  const [customMode, setCustomMode] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setCustomMode(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function openCustomMode() {
    setDraftFrom(appliedFrom);
    setDraftTo(appliedTo);
    setCustomMode(true);
  }

  function applyCustomRange() {
    setAppliedFrom(draftFrom);
    setAppliedTo(draftTo);
    setRange("custom");
    setCustomMode(false);
    setMenuOpen(false);
  }

  const filtered = errands.filter((e) => {
    const created = new Date(e.createdAt);
    if (range === "custom") {
      if (appliedFrom && created < new Date(appliedFrom)) return false;
      if (appliedTo) {
        const to = new Date(appliedTo);
        to.setHours(23, 59, 59, 999);
        if (created > to) return false;
      }
      return true;
    }
    const start = rangeStart(range);
    return !start || created >= start;
  });

  const revenueEtb = filtered
    .filter((e) => DONE_STATUSES.has(e.status))
    .reduce((sum, e) => sum + Number(e.baseSourcingFeeEtb) + Number(e.distanceFeeEtb), 0);

  const stats = [
    {
      label: "Total errands",
      value: filtered.filter((e) => !ISSUE_STATUSES.has(e.status)).length,
    },
    { label: "Active", value: filtered.filter((e) => ACTIVE_STATUSES.has(e.status)).length },
    {
      // Was "Completed today", but with the date-range filter above now
      // controlling the period, hardcoding "today" here too was redundant
      // at best and wrong at worst (e.g. showing 0 while viewing "Last 6
      // months" just because nothing happened to complete today specifically).
      label: "Completed",
      value: filtered.filter((e) => DONE_STATUSES.has(e.status)).length,
    },
    {
      label: "Issues",
      value: filtered.filter((e) => ISSUE_STATUSES.has(e.status)).length,
      warn: true,
    },
    { label: "Online runners", value: onlineRunners },
    { label: "Total Revenue", value: `${revenueEtb.toLocaleString()} ETB` },
  ];

  const rangeLabel =
    range === "custom"
      ? appliedFrom || appliedTo
        ? `${appliedFrom || "…"} – ${appliedTo || "…"}`
        : "Custom range"
      : (PRESETS.find((p) => p.key === range)?.label ?? "All time");

  return (
    <>
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dispatch</h1>
          <p className="text-white/60">On-demand errands &amp; delivery — live queue</p>
        </div>

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => {
              setMenuOpen((v) => !v);
              setCustomMode(false);
            }}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-base font-medium text-white transition-colors hover:bg-white/10"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5 text-white/60">
              <rect x="3" y="4.5" width="18" height="16" rx="2" />
              <path strokeLinecap="round" d="M3 9.5h18M8 3v3M16 3v3" />
            </svg>
            {rangeLabel}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className={`h-4 w-4 text-white/40 transition-transform ${menuOpen ? "rotate-180" : ""}`}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full z-20 mt-2 w-72 rounded-xl border border-white/10 bg-[#0B2440] p-2 shadow-xl">
              {customMode ? (
                <>
                  <div className="mb-1 flex items-center gap-2 px-1 py-1">
                    <button
                      onClick={() => setCustomMode(false)}
                      className="cursor-pointer rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
                      aria-label="Back to presets"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
                      </svg>
                    </button>
                    <span className="text-sm font-semibold text-white">Custom range</span>
                  </div>

                  <div className="space-y-3 px-1 pb-1 pt-1">
                    <label className="block text-xs text-white/50">
                      From
                      <input
                        type="date"
                        value={draftFrom}
                        max={draftTo || todayStr()}
                        onChange={(e) => setDraftFrom(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-sm text-white [color-scheme:dark]"
                      />
                    </label>
                    <label className="block text-xs text-white/50">
                      To
                      <input
                        type="date"
                        value={draftTo}
                        min={draftFrom || undefined}
                        max={todayStr()}
                        onChange={(e) => setDraftTo(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-sm text-white [color-scheme:dark]"
                      />
                    </label>
                    <button
                      onClick={applyCustomRange}
                      disabled={!draftFrom && !draftTo}
                      className="w-full cursor-pointer rounded-lg bg-[var(--color-amber)] py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Apply
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {PRESETS.map((p) => (
                    <button
                      key={p.key}
                      onClick={() => {
                        setRange(p.key);
                        setMenuOpen(false);
                      }}
                      className={`block w-full cursor-pointer rounded-lg px-4 py-2.5 text-left text-base transition-colors ${
                        range === p.key
                          ? "bg-[var(--color-amber)] text-white"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}

                  <div className="my-2 border-t border-white/10" />

                  <button
                    onClick={openCustomMode}
                    className={`block w-full cursor-pointer rounded-lg px-4 py-2.5 text-left text-base transition-colors ${
                      range === "custom"
                        ? "bg-[var(--color-amber)] text-white"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    Custom range
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-white/10 bg-white/5 p-4 transition-colors hover:bg-white/[0.08]"
          >
            <p
              className={`text-2xl font-bold ${"warn" in s && s.warn && Number(s.value) > 0 ? "text-[var(--color-danger)]" : "text-white"}`}
            >
              {s.value}
            </p>
            <p className="text-xs text-white/60">{s.label}</p>
          </div>
        ))}
      </div>

      <DispatchList errands={filtered} />
    </>
  );
}
