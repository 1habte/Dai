"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "./ConfirmDialog";

export function SignOutButton() {
  const router = useRouter();
  const supabase = createClient();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setConfirming(true)}
        className="w-full cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/80 hover:bg-white/5 hover:text-white"
      >
        Sign out
      </button>
      <ConfirmDialog
        open={confirming}
        title="Sign out?"
        message="You'll need to verify your phone number again to sign back in."
        confirmLabel="Sign out"
        loading={loading}
        onConfirm={signOut}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
