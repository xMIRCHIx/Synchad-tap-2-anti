import { redirect } from "next/navigation";
import { getAuthenticatedAdmin, getWorkspaceSettings } from "@/lib/supabase/auth";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    redirect("/login?error=unauthorized");
  }

  const settings = await getWorkspaceSettings();

  return (
    <AppShell admin={admin} settings={settings}>
      {children}
    </AppShell>
  );
}
