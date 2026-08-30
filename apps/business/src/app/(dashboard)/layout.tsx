import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/SignOutButton";
import { ApplyBusinessForm } from "@/components/ApplyBusinessForm";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

type Business = {
  id: string;
  name: string;
  applicationStatus: "pending" | "approved" | "rejected";
} | null;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims) {
    redirect("/login");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const meRes = await fetch(`${API_URL}/businesses/me`, {
    headers: { Authorization: `Bearer ${session?.access_token}` },
    cache: "no-store",
  });

  if (!meRes.ok) {
    redirect("/login");
  }

  const business: Business = await meRes.json();

  if (!business) {
    return <ApplyBusinessForm />;
  }

  if (business.applicationStatus !== "approved") {
    return (
      <main className="flex min-h-screen flex-1 items-center justify-center bg-[var(--color-navy)] px-6 text-center">
        <div>
          <p className="mb-4 text-white">
            {business.applicationStatus === "pending"
              ? "Your application is under review."
              : "Your application was not approved."}
          </p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-gray-200 px-8 py-4">
        <nav className="flex items-center gap-6">
          <span className="font-bold text-[var(--color-navy)]">{business.name}</span>
          <Link href="/" className="text-sm text-[var(--color-slate)] hover:text-[var(--color-navy)]">
            Products
          </Link>
        </nav>
        <SignOutButton />
      </header>
      {children}
    </div>
  );
}
