import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedAdmin, getWorkspaceSettings } from "@/lib/supabase/auth";
import { SettingsClient } from "@/components/settings/settings-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { QrPreset } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = createSupabaseAdminClient();
  const [admin, settings, presetsRes] = await Promise.all([
    getAuthenticatedAdmin(),
    getWorkspaceSettings(),
    supabase.from("qr_presets").select("*").order("created_at", { ascending: true }),
  ]);

  if (!admin) redirect("/login");

  return (
    <SettingsClient
      settings={settings}
      presets={(presetsRes.data ?? []) as QrPreset[]}
      admin={admin}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
