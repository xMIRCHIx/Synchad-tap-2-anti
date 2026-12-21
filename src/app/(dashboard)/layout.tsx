import { redirect } from "next/navigation";
import { getAuthenticatedAdmin, getWorkspaceSettings } from "@/lib/supabase/auth";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Fetch admin + workspace settings in parallel to halve layout latency
  const [admin, settings] = await Promise.all([
    getAuthenticatedAdmin(),
    getWorkspaceSettings(),
  ]);

  if (!admin) {
    redirect("/login?error=unauthorized");
  }

  return (
    <AppShell admin={admin} settings={settings}>
      {children}
    </AppShell>
  );
}
