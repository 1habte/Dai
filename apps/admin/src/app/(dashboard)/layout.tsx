import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/SignOutButton";
import { CompleteProfileForm } from "@/components/CompleteProfileForm";
import { Sidebar } from "@/components/Sidebar";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims) {
    redirect("/login");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const meRes = await fetch(`${API_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${session?.access_token}` },
    cache: "no-store",
  });

  if (!meRes.ok) {
    redirect("/login");
  }

  const profile: { role: string; fullName: string | null; phone: string } = await meRes.json();

  if (profile.role !== "admin") {
    return (
      <main className="flex min-h-screen flex-1 items-center justify-center bg-[var(--color-navy)] px-6 text-center">
        <div className="w-full max-w-xs">
          <p className="mb-4 text-white">This account doesn&apos;t have admin access.</p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  if (!profile.fullName) {
    return <CompleteProfileForm />;
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar phone={profile.phone} />
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
