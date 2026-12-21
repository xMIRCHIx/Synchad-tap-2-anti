import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedAdmin, getWorkspaceSettings } from "@/lib/supabase/auth";
import { SettingsClient } from "@/components/settings/settings-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { QrPreset } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) redirect("/login");

  const supabase = createSupabaseAdminClient();
  const [settings, presetsRes] = await Promise.all([
    getWorkspaceSettings(),
    supabase.from("qr_presets").select("*").order("created_at", { ascending: true }),
  ]);

  return (
    <SettingsClient
      settings={settings}
      presets={(presetsRes.data ?? []) as QrPreset[]}
      admin={admin}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
