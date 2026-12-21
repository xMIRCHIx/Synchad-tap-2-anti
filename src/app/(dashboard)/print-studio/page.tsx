import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PrintStudioClient } from "@/components/print-studio/print-studio-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { Batch, PrintTemplate, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PrintStudioPage() {
  const supabase = createSupabaseAdminClient();

  const [productsRes, batchesRes, templatesRes] = await Promise.all([
    supabase
      .from("products")
      .select("*, customers(id, name, business_name)")
      .order("product_code", { ascending: true }),
    supabase.from("batches").select("id, name").order("created_at", { ascending: false }),
    supabase
      .from("print_templates")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <PrintStudioClient
      products={(productsRes.data ?? []) as Product[]}
      batches={(batchesRes.data ?? []) as Pick<Batch, "id" | "name">[]}
      templates={(templatesRes.data ?? []) as PrintTemplate[]}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
