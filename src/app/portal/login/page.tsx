import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/portal-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalLoginClient } from "@/components/portal/portal-login-client";

export const dynamic = "force-dynamic";

export default async function PortalLoginPage() {
  const session = await getPortalSession();
  if (session) {
    const supabase = createSupabaseAdminClient();
    const { data: acc } = await supabase
      .from("portal_accounts")
      .select("is_active")
      .eq("id", session.accountId)
      .maybeSingle();
    if (acc?.is_active) {
      redirect("/portal");
    }
  }

  return <PortalLoginClient />;
}
