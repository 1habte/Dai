"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const VARIANTS = {
  onDark: "border-white/15 text-white/80 hover:bg-white/5 hover:text-white",
  onAmber: "border-black/15 text-[var(--color-navy)]/80 hover:bg-black/5 hover:text-[var(--color-navy)]",
};

export function SignOutButton({ variant = "onDark" }: { variant?: keyof typeof VARIANTS }) {
  const router = useRouter();
  const supabase = createClient();

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      onClick={signOut}
      className={`w-full cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-medium ${VARIANTS[variant]}`}
    >
      Sign out
    </button>
  );
}
