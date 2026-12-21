import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceSettings } from "@/lib/supabase/auth";
import { SettingsClient } from "@/components/settings/settings-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { QrPreset } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = createSupabaseAdminClient();
  const [settings, presetsRes] = await Promise.all([
    getWorkspaceSettings(),
    supabase.from("qr_presets").select("*").order("created_at", { ascending: true }),
  ]);

  return (
    <SettingsClient
      settings={settings}
      presets={(presetsRes.data ?? []) as QrPreset[]}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
