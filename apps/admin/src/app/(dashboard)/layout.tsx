import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CompleteProfileForm } from "@/components/CompleteProfileForm";
import { Sidebar } from "@/components/Sidebar";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login");
  }

  const meRes = await fetch(`${API_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${session?.access_token}` },
    cache: "no-store",
  });

  if (!meRes.ok) {
    redirect("/login");
  }

  const profile: { role: string; fullName: string | null; phone: string; photoUrl: string | null } =
    await meRes.json();

  // Deliberately generic — this account is real and authenticated, it just
  // isn't an admin, and a rejection page that says so confirms both of
  // those facts to whoever is signed in. A plain redirect back to login
  // with a generic error reveals neither.
  if (profile.role !== "admin") {
    redirect("/login?error=1");
  }

  if (!profile.fullName) {
    return <CompleteProfileForm />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-navy)]">
      <Sidebar phone={profile.phone} fullName={profile.fullName} photoUrl={profile.photoUrl} />
      <div className="flex-1 overflow-y-auto bg-[var(--color-navy-light)] pt-16 md:pt-0">{children}</div>
    </div>
  );
}
