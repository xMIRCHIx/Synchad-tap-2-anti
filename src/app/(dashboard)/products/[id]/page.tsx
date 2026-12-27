import { notFound } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceSettings } from "@/lib/supabase/auth";
import { ProductDetailClient } from "@/components/products/product-detail-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type {
  AnalyticsSeriesPoint,
  Customer,
  Product,
  QrPreset,
  ScanEvent,
  UrlChangeLog,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createSupabaseAdminClient();

  const [
    settings,
    { data: product, error },
    customersRes,
    presetsRes,
    seriesRes,
    eventsRes,
    historyRes,
    reviewProfileRes,
  ] = await Promise.all([
    getWorkspaceSettings(),
    supabase
      .from("products")
      .select("*, customers(id, name, business_name, phone, email), batches(id, name)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("customers")
      .select("id, name, business_name")
      .order("name", { ascending: true }),
    supabase.from("qr_presets").select("*").order("created_at", { ascending: true }),
    supabase.rpc("get_analytics_series", { p_days: 30, p_product_id: id }),
    supabase
      .from("scan_events")
      .select("*")
      .eq("product_id", id)
      .order("scanned_at", { ascending: false })
      .limit(50),
    supabase
      .from("url_change_logs")
      .select("*")
      .eq("product_id", id)
      .order("changed_at", { ascending: false })
      .limit(30),
    supabase
      .from("review_profiles")
      .select("google_review_url")
      .eq("product_id", id)
      .maybeSingle(),
  ]);

  if (error || !product) notFound();

  return (
    <ProductDetailClient
      product={product as Product}
      customers={(customersRes.data ?? []) as Pick<Customer, "id" | "name" | "business_name">[]}
      presets={(presetsRes.data ?? []) as QrPreset[]}
      series={(seriesRes.data ?? []) as AnalyticsSeriesPoint[]}
      events={(eventsRes.data ?? []) as ScanEvent[]}
      history={(historyRes.data ?? []) as UrlChangeLog[]}
      initialGoogleReviewUrl={(reviewProfileRes.data?.google_review_url as string | null) ?? ""}
      settings={settings}
      baseUrl={getPublicBaseUrl()}
    />
  );
}
