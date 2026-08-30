"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [localNumber, setLocalNumber] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = COUNTRY_CODE + localNumber;

  async function sendCode() {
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

  async function verifyCode() {
    setError(null);
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone,
      token: code,
      type: "sms",
    });
    setLoading(false);
    if (verifyError) {
      setError(verifyError.message);
      return;
    }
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
        <h1 className="mb-1 text-2xl font-bold text-white">Runnr for Business</h1>
        <p className="mb-8 text-sm text-[#B9C4D0]">
          {step === "phone"
            ? "Sign in with your phone number."
            : `Enter the code sent to ${phone}.`}
        </p>

        {step === "phone" ? (
          <>
            <div className="mb-4 flex items-center rounded-2xl border border-white/15 bg-white/8 px-4 py-3">
              <span className="mr-3 font-bold text-white">{COUNTRY_CODE}</span>
              <div className="mr-3 h-5 w-px bg-white/20" />
              <input
                className="w-full bg-transparent text-white outline-none"
                inputMode="numeric"
                maxLength={LOCAL_NUMBER_LENGTH}
                value={localNumber}
                onChange={(e) =>
                  setLocalNumber(e.target.value.replace(/\D/g, "").slice(0, LOCAL_NUMBER_LENGTH))
                }
              />
            </div>
            {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
            <button
              className="w-full cursor-pointer rounded-2xl bg-[var(--color-amber)] py-3 font-bold text-[var(--color-navy)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={loading || localNumber.length < LOCAL_NUMBER_LENGTH}
              onClick={sendCode}
            >
              {loading ? "Sending…" : "Send Code"}
            </button>
          </>
        ) : (
          <>
            <input
              className="mb-4 w-full rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-center text-xl tracking-[0.5em] text-white outline-none"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
            <button
              className="mb-4 w-full cursor-pointer rounded-2xl bg-[var(--color-amber)] py-3 font-bold text-[var(--color-navy)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={loading || code.length < 6}
              onClick={verifyCode}
            >
              {loading ? "Verifying…" : "Verify"}
            </button>
            <button
              className="w-full cursor-pointer text-center text-sm text-[#B9C4D0]"
              onClick={() => setStep("phone")}
            >
              Use a different number
            </button>
          </>
        )}
      </div>
    </main>
  );
}
