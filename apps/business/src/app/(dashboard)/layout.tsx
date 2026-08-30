import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/SignOutButton";
import { ApplyBusinessForm } from "@/components/ApplyBusinessForm";
import { Sidebar } from "@/components/Sidebar";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

type Business = {
  id: string;
  name: string;
  phone: string;
  applicationStatus: "pending" | "approved" | "rejected";
} | null;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login");
  }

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
    <div className="flex min-h-screen bg-[var(--color-navy)]">
      <Sidebar businessName={business.name} phone={business.phone} />
      <div className="flex-1 overflow-y-auto bg-[var(--color-navy-light)]">{children}</div>
    </div>
  );
}
