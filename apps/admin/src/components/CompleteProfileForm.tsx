"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "./Dots";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export function CompleteProfileForm() {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || name.trim().length < 2) return;
    setError(null);
    setLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${API_URL}/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ fullName: name.trim() }),
      });
      if (!res.ok) throw new Error(`API responded with ${res.status}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-navy)] px-6">
      <div className="w-full max-w-sm text-center">
        <Image
          src="/runnr_mark_on_dark.png"
          alt="Runnr"
          width={108}
          height={108}
          className="mx-auto mb-6"
        />
        <h1 className="mb-8 text-2xl font-bold text-white">Who should we call you?</h1>

        <form onSubmit={submit}>
          <input
            className="mb-4 w-full rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-white outline-none transition-colors focus:border-[var(--color-amber)]"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            autoCapitalize="words"
            autoComplete="name"
          />
          {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            className="flex w-full cursor-pointer items-center justify-center rounded-2xl bg-[var(--color-amber)] py-3 font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={loading || name.trim().length < 2}
          >
            {loading ? <Dots variant="onDark" /> : "Continue"}
          </button>
        </form>
      </div>
    </main>
  );
}
