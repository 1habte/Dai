"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";
const PENDING_POLL_MS = 20000;

type BadgeKey = "runners" | "businesses";

const NAV_ITEMS: {
  href: string;
  label: string;
  badgeKey?: BadgeKey;
  icon: React.ReactNode;
}[] = [
  {
    href: "/",
    label: "Dispatch",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M3 7.5 12 3l9 4.5M3 7.5v9L12 21m-9-4.5L12 21m9-13.5v9L12 21m9-9v9"
      />
    ),
  },
  {
    href: "/runners",
    label: "Runners",
    badgeKey: "runners",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.25a7.5 7.5 0 0 1 15 0"
      />
    ),
  },
  {
    href: "/business-applications",
    label: "Businesses",
    badgeKey: "businesses",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M3 9.75 12 4l9 5.75M4.5 9.75v10.5h15V9.75M9.75 20.25v-6h4.5v6"
      />
    ),
  },
  {
    href: "/customers",
    label: "Customers",
    icon: (
      <>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M4.501 20.118a7.5 7.5 0 0 1 14.998 0"
        />
      </>
    ),
  },
  {
    href: "/pricing",
    label: "Pricing",
    icon: (
      <>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M9.568 3H5.25A2.25 2.25 0 0 0 3 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 0 0 5.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 0 0 9.568 3Z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 6h.008v.008H6V6Z" />
      </>
    ),
  },
  {
    href: "/admins",
    label: "Admins",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
      />
    ),
  },
];

export function Sidebar({
  phone,
  fullName,
  photoUrl,
}: {
  phone: string;
  fullName: string;
  photoUrl: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pendingCounts, setPendingCounts] = useState<Record<BadgeKey, number>>({ runners: 0, businesses: 0 });

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function loadCounts() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      const headers = { Authorization: `Bearer ${session.access_token}` };
      try {
        const [runnersRes, businessesRes] = await Promise.all([
          fetch(`${API_URL}/runners/applications?status=pending`, { headers, cache: "no-store" }),
          fetch(`${API_URL}/businesses/applications?status=pending`, { headers, cache: "no-store" }),
        ]);
        if (cancelled) return;
        const [runners, businesses] = await Promise.all([
          runnersRes.ok ? runnersRes.json() : [],
          businessesRes.ok ? businessesRes.json() : [],
        ]);
        if (cancelled) return;
        setPendingCounts({ runners: runners.length, businesses: businesses.length });
      } catch {
        // Best-effort — the nav still works without badges if the backend's unreachable.
      }
    }

    loadCounts();
    const interval = setInterval(loadCounts, PENDING_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        className="fixed left-4 top-4 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg bg-[var(--color-navy)] text-white shadow-lg transition-transform hover:scale-105 active:scale-95 md:hidden"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
        </svg>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          style={{ animation: "runnr-fade-in 0.2s ease-out" }}
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-72 flex-shrink-0 flex-col overflow-hidden bg-[var(--color-navy)] transition-transform duration-300 ease-out md:static md:translate-x-0 md:shadow-none ${
          open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {/* Faint brand glow behind the logo — decorative only, kept subtle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-[var(--color-amber)]/10 blur-3xl"
        />

        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="relative flex items-center justify-start border-b border-white/5 px-6 py-6 pl-14 transition-opacity hover:opacity-80"
        >
          {/* The wordmark's native aspect ratio is ~1.8:1 — sized to match
              at these dimensions so it isn't stretched. */}
          <Image
            src="/dai_logo_transparent.png"
            alt="Dai"
            width={78}
            height={43}
            className="relative z-10"
          />
        </Link>

        <nav className="flex flex-1 flex-col gap-3 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const pendingCount = item.badgeKey ? pendingCounts[item.badgeKey] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`group relative flex items-center gap-4 overflow-hidden rounded-lg border-l-4 px-4 py-3.5 text-base font-medium transition-all duration-200 ease-out ${
                  active
                    ? "border-[var(--color-amber)] bg-gradient-to-r from-[var(--color-amber)]/15 to-transparent text-[var(--color-amber)]"
                    : "border-transparent text-white/70 hover:translate-x-0.5 hover:border-white/20 hover:bg-white/5 hover:text-white"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  className="h-6 w-6 flex-shrink-0 transition-transform duration-200 group-hover:scale-110"
                >
                  {item.icon}
                </svg>
                {item.label}
                {pendingCount > 0 && (
                  <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-danger)] px-1.5 text-xs font-bold text-white">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-5 py-4">
          <Link
            href="/settings"
            onClick={() => setOpen(false)}
            className="group flex items-center gap-3 rounded-lg px-1 py-1.5 transition-colors hover:bg-white/5"
          >
            {photoUrl ? (
              <Image
                src={photoUrl}
                alt={fullName}
                width={40}
                height={40}
                className="h-10 w-10 flex-shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-amber)] font-bold text-[var(--color-navy)]">
                {fullName[0]?.toUpperCase() ?? "?"}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{fullName}</p>
              <p className="truncate text-xs text-white/50">{phone}</p>
            </div>
          </Link>
        </div>
      </aside>
    </>
  );
}
