"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "./SignOutButton";

const NAV_ITEMS = [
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
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M3 9.75 12 4l9 5.75M4.5 9.75v10.5h15V9.75M9.75 20.25v-6h4.5v6"
      />
    ),
  },
];

export function Sidebar({ phone }: { phone: string }) {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-56 flex-shrink-0 flex-col bg-[var(--color-amber)]">
      <div className="flex items-center gap-3 px-6 py-6">
        <Image src="/runnr_mark_on_dark.png" alt="Runnr" width={32} height={32} />
        <span className="font-bold text-[var(--color-navy)]">Admin Portal</span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg border-l-4 px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "border-[var(--color-navy)] bg-black/10 text-[var(--color-navy)]"
                  : "border-transparent text-[var(--color-navy)]/70 hover:bg-black/5 hover:text-[var(--color-navy)]"
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="h-5 w-5 flex-shrink-0">
                {item.icon}
              </svg>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-black/10 px-6 py-4">
        <p className="mb-3 text-xs text-[var(--color-navy)]/60">{phone}</p>
        <SignOutButton variant="onAmber" />
      </div>
    </aside>
  );
}
