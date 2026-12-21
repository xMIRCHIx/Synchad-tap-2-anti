import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceSettings } from "@/lib/supabase/auth";
import { CustomersClient } from "@/components/customers/customers-client";
import type { Customer, CustomerWithStats, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const supabase = createSupabaseAdminClient();
  const settings = await getWorkspaceSettings();

  const [customersRes, productsRes] = await Promise.all([
    supabase.from("customers").select("*").order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, product_code, name, product_type, status, customer_id, selling_price, amount_paid, payment_status, qr_scan_count, nfc_tap_count")
      .not("customer_id", "is", null),
  ]);

  const rawCustomers = (customersRes.data ?? []) as Customer[];
  const products = (productsRes.data ?? []) as Pick<
    Product,
    | "id"
    | "product_code"
    | "name"
    | "product_type"
    | "status"
    | "customer_id"
    | "selling_price"
    | "amount_paid"
    | "payment_status"
    | "qr_scan_count"
    | "nfc_tap_count"
  >[];

  const productsByCustomer: Record<string, typeof products> = {};

  const customers: CustomerWithStats[] = rawCustomers.map((c) => {
    const owned = products.filter((p) => p.customer_id === c.id);
    productsByCustomer[c.id] = owned;
    return {
      ...c,
      product_count: owned.length,
      total_selling: owned.reduce((s, p) => s + Number(p.selling_price || 0), 0),
      total_paid: owned.reduce((s, p) => s + Number(p.amount_paid || 0), 0),
      total_scans: owned.reduce((s, p) => s + Number(p.qr_scan_count || 0), 0),
      total_taps: owned.reduce((s, p) => s + Number(p.nfc_tap_count || 0), 0),
    };
  });

  return (
    <CustomersClient
      customers={customers}
      productsByCustomer={productsByCustomer}
      settings={settings}
    />
  );
}
