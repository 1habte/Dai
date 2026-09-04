"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  // Deliberately generic — this fires just as often for "wrong account" as
  // for "right account, not an admin," and the two shouldn't be distinguishable.
  const accessDenied = searchParams.get("error") === "1";

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [localNumber, setLocalNumber] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = COUNTRY_CODE + localNumber;

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (loading || localNumber.length < LOCAL_NUMBER_LENGTH) return;
    setError(null);
    setLoading(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({ phone });
    setLoading(false);
    if (otpError) {
      setError(otpError.message);
      return;
    }
    setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (loading || code.length < 6) return;
    setError(null);
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone,
      token: code,
      type: "sms",
    });
    if (verifyError) {
      setLoading(false);
      setError(verifyError.message);
      return;
    }
    // Leave loading=true — the dashboard's loading.tsx takes over the moment
    // navigation starts, so the spinner stays continuous instead of flickering.
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-navy)] px-6">
      <div className="w-full max-w-sm text-center">
        <Image
          src="/runnr_mark_on_dark.png"
          alt="Runnr"
          width={140}
          height={140}
          className="mx-auto mb-6"
        />
        <h1 className="mb-1 text-2xl font-bold text-white">Admin Portal</h1>

        {accessDenied && (
          <p className="mb-4 rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-4 py-2.5 text-sm text-[var(--color-danger)]">
            Something went wrong. Please try again.
          </p>
        )}

        <p className="mb-8 text-sm text-[var(--color-mist)]">
          {step === "phone"
            ? "Sign in with your phone number."
            : `Enter the code sent to ${phone}.`}
        </p>

        {step === "phone" ? (
          <form onSubmit={sendCode}>
            <div className="mb-4 flex items-center rounded-2xl border border-white/15 bg-white/8 px-4 py-3">
              <span className="mr-3 font-bold text-white">{COUNTRY_CODE}</span>
              <div className="mr-3 h-5 w-px bg-white/20" />
              <input
                className="w-full bg-transparent text-white outline-none"
                inputMode="numeric"
                autoFocus
                maxLength={LOCAL_NUMBER_LENGTH}
                value={localNumber}
                onChange={(e) =>
                  setLocalNumber(e.target.value.replace(/\D/g, "").slice(0, LOCAL_NUMBER_LENGTH))
                }
              />
            </div>
            {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
            <button
              type="submit"
              className="w-full cursor-pointer rounded-2xl bg-[var(--color-amber)] py-3 font-bold text-[var(--color-navy)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={loading || localNumber.length < LOCAL_NUMBER_LENGTH}
            >
              {loading ? <Dots variant="onAmber" /> : "Send Code"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode}>
            <input
              className="mb-4 w-full rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-center text-xl tracking-[0.5em] text-white outline-none"
              inputMode="numeric"
              autoFocus
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
            <button
              type="submit"
              className="mb-4 w-full cursor-pointer rounded-2xl bg-[var(--color-amber)] py-3 font-bold text-[var(--color-navy)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={loading || code.length < 6}
            >
              {loading ? <Dots variant="onAmber" /> : "Verify"}
            </button>
            <button
              type="button"
              className="w-full cursor-pointer text-center text-sm text-[var(--color-mist)]"
              onClick={() => setStep("phone")}
            >
              Use a different number
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
