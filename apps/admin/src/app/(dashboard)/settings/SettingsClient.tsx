"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { Dots } from "@/components/Dots";
import { SignOutButton } from "@/components/SignOutButton";

const COUNTRY_CODE = "+251";
const LOCAL_NUMBER_LENGTH = 9;

export function SettingsClient({
  initialFullName,
  initialPhone,
  initialPhotoUrl,
  apiUrl,
}: {
  initialFullName: string;
  initialPhone: string;
  initialPhotoUrl: string | null;
  apiUrl: string;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [photoUrl, setPhotoUrl] = useState(initialPhotoUrl);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(initialFullName);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);

  async function uploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets picking the exact same file again re-fire onChange
    if (!file) return;
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`${apiUrl}/auth/me/photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.access_token}` },
        body: form,
      });
      if (!res.ok) throw new Error("Could not upload your photo.");
      const updated: { photoUrl: string } = await res.json();
      setPhotoUrl(updated.photoUrl);
      router.refresh();
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  const [changingPhone, setChangingPhone] = useState(false);
  const [phoneStep, setPhoneStep] = useState<"phone" | "code">("phone");
  const [localNumber, setLocalNumber] = useState("");
  const [code, setCode] = useState("");
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const newPhone = COUNTRY_CODE + localNumber;

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (savingName || trimmed.length < 2 || trimmed === initialFullName) return;
    setNameError(null);
    setNameSaved(false);
    setSavingName(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(`${apiUrl}/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ fullName: trimmed }),
      });
      if (!res.ok) throw new Error("Could not save your name.");
      setNameSaved(true);
      router.refresh();
    } catch (err) {
      setNameError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSavingName(false);
    }
  }

  function closePhoneForm() {
    setChangingPhone(false);
    setPhoneStep("phone");
    setLocalNumber("");
    setCode("");
    setPhoneError(null);
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (phoneLoading || localNumber.length < LOCAL_NUMBER_LENGTH) return;
    setPhoneError(null);
    setPhoneLoading(true);
    const { error } = await supabase.auth.updateUser({ phone: newPhone });
    setPhoneLoading(false);
    if (error) {
      setPhoneError(error.message);
      return;
    }
    setPhoneStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (phoneLoading || code.length < 6) return;
    setPhoneError(null);
    setPhoneLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      phone: newPhone,
      token: code,
      type: "phone_change",
    });
    if (error) {
      setPhoneLoading(false);
      setPhoneError(error.message);
      return;
    }
    // The phone change already succeeded in Supabase — best-effort resync of
    // the Prisma copy (auth/me upserts on read) before refreshing the page.
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      await fetch(`${apiUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
        cache: "no-store",
      });
    } catch {
      // ignore — see comment above
    }
    setPhoneLoading(false);
    closePhoneForm();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="mb-3 font-semibold text-white">Profile picture</h2>

        <div className="flex items-center gap-4">
          {photoUrl ? (
            <Image
              src={photoUrl}
              alt={fullName}
              width={72}
              height={72}
              className="h-[72px] w-[72px] flex-shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-[72px] w-[72px] flex-shrink-0 items-center justify-center rounded-full bg-[var(--color-amber)] text-2xl font-bold text-[var(--color-navy)]">
              {fullName[0]?.toUpperCase() ?? "?"}
            </div>
          )}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={uploadPhoto}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white/80 transition-colors hover:border-[var(--color-amber)]/40 hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploadingPhoto ? <Dots variant="onAmber" /> : "Change photo"}
            </button>
          </div>
        </div>
        {photoError && <p className="mt-3 text-sm text-[var(--color-danger)]">{photoError}</p>}
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="mb-1 font-semibold text-white">Name</h2>

        <form onSubmit={saveName} className="flex flex-col gap-3 sm:flex-row">
          <input
            className="flex-1 rounded-xl border border-white/15 bg-white/8 px-4 py-3 text-white outline-none transition-colors focus:border-[var(--color-amber)]"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setNameSaved(false);
            }}
            autoCapitalize="words"
            autoComplete="name"
          />
          <button
            type="submit"
            disabled={savingName || fullName.trim().length < 2 || fullName.trim() === initialFullName}
            className="flex cursor-pointer items-center justify-center rounded-xl bg-[var(--color-amber)] px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingName ? <Dots variant="onAmber" /> : "Save"}
          </button>
        </form>
        {nameError && <p className="mt-3 text-sm text-[var(--color-danger)]">{nameError}</p>}
        {nameSaved && !nameError && <p className="mt-3 text-sm text-emerald-400">Saved.</p>}
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="mb-1 font-semibold text-white">Phone number</h2>

        {!changingPhone ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-white">{initialPhone}</span>
            <button
              onClick={() => setChangingPhone(true)}
              className="flex-shrink-0 cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:border-[var(--color-amber)]/40 hover:bg-white/5 hover:text-white"
            >
              Change
            </button>
          </div>
        ) : (
          <div style={{ animation: "runnr-fade-in 0.15s ease-out" }}>
            {phoneStep === "phone" ? (
              <form onSubmit={sendCode} className="flex flex-col gap-3 sm:flex-row">
                <div className="flex flex-1 items-center rounded-xl border border-white/15 bg-white/8 px-4 py-3">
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
                <button
                  type="submit"
                  disabled={phoneLoading || localNumber.length < LOCAL_NUMBER_LENGTH}
                  className="flex cursor-pointer items-center justify-center rounded-xl bg-[var(--color-amber)] px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {phoneLoading ? <Dots variant="onAmber" /> : "Send Code"}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyCode} className="flex flex-col gap-3 sm:flex-row">
                <input
                  className="flex-1 rounded-xl border border-white/15 bg-white/8 px-4 py-3 text-center text-lg tracking-[0.4em] text-white outline-none"
                  inputMode="numeric"
                  autoFocus
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <button
                  type="submit"
                  disabled={phoneLoading || code.length < 6}
                  className="flex cursor-pointer items-center justify-center rounded-xl bg-[var(--color-amber)] px-6 py-3 font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {phoneLoading ? <Dots variant="onAmber" /> : "Verify"}
                </button>
              </form>
            )}
            {phoneStep === "code" && (
              <p className="mt-2 text-xs text-white/50">Code sent to {newPhone}.</p>
            )}
            {phoneError && <p className="mt-3 text-sm text-[var(--color-danger)]">{phoneError}</p>}
            <button
              onClick={closePhoneForm}
              className="mt-3 cursor-pointer text-sm text-white/50 hover:text-white"
            >
              Cancel
            </button>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="mb-3 font-semibold text-white">Account</h2>
        <SignOutButton />
      </section>
    </div>
  );
}
