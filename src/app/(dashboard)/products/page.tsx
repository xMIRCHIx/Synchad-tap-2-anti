import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceSettings } from "@/lib/supabase/auth";
import { ProductsClient } from "@/components/products/products-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { Batch, Customer, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const supabase = createSupabaseAdminClient();
  const settings = await getWorkspaceSettings();

  const [productsRes, customersRes, batchesRes] = await Promise.all([
    supabase
      .from("products")
      .select("*, customers(id, name, business_name, phone, email), batches(id, name)")
      .order("created_at", { ascending: false }),
    supabase
      .from("customers")
      .select("id, name, business_name")
      .order("name", { ascending: true }),
    supabase.from("batches").select("id, name").order("created_at", { ascending: false }),
  ]);

  return (
    <ProductsClient
      initialProducts={(productsRes.data ?? []) as Product[]}
      customers={(customersRes.data ?? []) as Pick<Customer, "id" | "name" | "business_name">[]}
      batches={(batchesRes.data ?? []) as Pick<Batch, "id" | "name">[]}
      settings={settings}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
