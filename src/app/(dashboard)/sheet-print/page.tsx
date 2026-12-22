import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceSettings } from "@/lib/supabase/auth";
import { SheetPrintClient } from "@/components/sheet-print/sheet-print-client";
import type { StandProductItem } from "@/components/designs/stand-designs-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { Batch } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SheetPrintPage() {
  const supabase = createSupabaseAdminClient();
  const [productsRes, batchesRes, settings] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, product_code, name, product_type, qr_short_code, nfc_short_code, batch_id, qr_config, customers(id, name, business_name)"
      )
      .order("product_code", { ascending: true }),
    supabase.from("batches").select("id, name").order("created_at", { ascending: false }),
    getWorkspaceSettings(),
  ]);

  return (
    <SheetPrintClient
      products={(productsRes.data ?? []) as unknown as StandProductItem[]}
      batches={(batchesRes.data ?? []) as Pick<Batch, "id" | "name">[]}
      settings={settings}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
