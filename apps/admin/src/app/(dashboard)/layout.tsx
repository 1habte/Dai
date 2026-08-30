import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/SignOutButton";
import { CompleteProfileForm } from "@/components/CompleteProfileForm";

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
        <div>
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
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-gray-200 px-8 py-4">
        <nav className="flex items-center gap-6">
          <span className="font-bold text-[var(--color-navy)]">Runnr Admin</span>
          <Link href="/" className="text-sm text-[var(--color-slate)] hover:text-[var(--color-navy)]">
            Dispatch
          </Link>
          <Link
            href="/runners"
            className="text-sm text-[var(--color-slate)] hover:text-[var(--color-navy)]"
          >
            Runners
          </Link>
          <Link
            href="/business-applications"
            className="text-sm text-[var(--color-slate)] hover:text-[var(--color-navy)]"
          >
            Businesses
          </Link>
        </nav>
        <div className="flex items-center gap-4">
          <span className="text-sm text-[var(--color-slate)]">{profile.phone}</span>
          <SignOutButton />
        </div>
      </header>
      {children}
    </div>
  );
}
