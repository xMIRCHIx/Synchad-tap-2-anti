import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceSettings } from "@/lib/supabase/auth";
import { BatchesClient } from "@/components/batches/batches-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { Batch, BatchWithStats, Customer, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function BatchesPage() {
  const supabase = createSupabaseAdminClient();
  const settings = await getWorkspaceSettings();

  const [batchesRes, productsRes, customersRes] = await Promise.all([
    supabase.from("batches").select("*").order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select(
        "id, batch_id, product_code, name, qr_short_code, nfc_short_code, qr_config, customer_id, nfc_written, qr_printed, delivered, qr_scan_count, nfc_tap_count, selling_price, cost_price, amount_paid"
      )
      .not("batch_id", "is", null),
    supabase.from("customers").select("id, name, business_name").order("name", { ascending: true }),
  ]);

  const rawBatches = (batchesRes.data ?? []) as Batch[];
  const products = (productsRes.data ?? []) as Pick<
    Product,
    | "id"
    | "batch_id"
    | "product_code"
    | "name"
    | "qr_short_code"
    | "nfc_short_code"
    | "qr_config"
    | "customer_id"
    | "nfc_written"
    | "qr_printed"
    | "delivered"
    | "qr_scan_count"
    | "nfc_tap_count"
    | "selling_price"
    | "cost_price"
    | "amount_paid"
  >[];

  const productsByBatch: Record<
    string,
    Pick<Product, "id" | "product_code" | "name" | "qr_short_code" | "nfc_short_code" | "qr_config">[]
  > = {};

  const batches: BatchWithStats[] = rawBatches.map((b) => {
    const items = products.filter((p) => p.batch_id === b.id);
    productsByBatch[b.id] = items.map((i) => ({
      id: i.id,
      product_code: i.product_code,
      name: i.name,
      qr_short_code: i.qr_short_code,
      nfc_short_code: i.nfc_short_code,
      qr_config: i.qr_config,
    }));
    return {
      ...b,
      assigned_count: items.filter((i) => i.customer_id !== null).length,
      nfc_written_count: items.filter((i) => i.nfc_written).length,
      qr_printed_count: items.filter((i) => i.qr_printed).length,
      delivered_count: items.filter((i) => i.delivered).length,
      total_scans: items.reduce((s, i) => s + Number(i.qr_scan_count || 0), 0),
      total_taps: items.reduce((s, i) => s + Number(i.nfc_tap_count || 0), 0),
      total_revenue: items.reduce((s, i) => s + Number(i.selling_price || 0), 0),
      total_cost: items.reduce((s, i) => s + Number(i.cost_price || 0), 0),
      total_paid: items.reduce((s, i) => s + Number(i.amount_paid || 0), 0),
    };
  });

  return (
    <BatchesClient
      batches={batches}
      productsByBatch={productsByBatch}
      customers={(customersRes.data ?? []) as Pick<Customer, "id" | "name" | "business_name">[]}
      settings={settings}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
