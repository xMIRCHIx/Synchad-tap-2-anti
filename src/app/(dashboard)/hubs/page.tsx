import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { HubsClient } from "@/components/hubs/hubs-client";
import type { SmartHub } from "@/lib/smart-hubs";
import { getPublicBaseUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HubsPage() {
  const supabase = createSupabaseAdminClient();
  const [hubsRes, productsRes, profilesRes] = await Promise.all([
    supabase.from("smart_hubs").select("*").order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, product_code, name, qr_short_code, nfc_short_code, destination_url")
      .order("product_code", { ascending: true }),
    supabase.from("review_profiles").select("product_id, google_review_url"),
  ]);

  const googleUrlByProduct: Record<string, string> = {};
  for (const pr of profilesRes.data ?? []) {
    if (pr.product_id && pr.google_review_url) {
      googleUrlByProduct[pr.product_id as string] = pr.google_review_url as string;
    }
  }

  const tableMissing = Boolean(
    hubsRes.error &&
      (hubsRes.error.code === "42P01" ||
        hubsRes.error.message.includes("smart_hubs") ||
        hubsRes.error.message.includes("schema cache"))
  );

  return (
    <HubsClient
      initialHubs={(hubsRes.data ?? []) as SmartHub[]}
      products={(productsRes.data ?? []) as {
        id: string;
        product_code: string;
        name: string;
        qr_short_code: string;
        nfc_short_code: string;
        destination_url: string | null;
      }[]}
      googleUrlByProduct={googleUrlByProduct}
      baseUrl={getPublicBaseUrl()}
      tableMissing={tableMissing}
    />
  );
}
