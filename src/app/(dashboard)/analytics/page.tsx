import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AnalyticsClient } from "@/components/analytics/analytics-client";
import type { AnalyticsSeriesPoint, Product, ScanEvent } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const sp = await searchParams;
  const parsed = Number(sp.days);
  const days = parsed === 7 || parsed === 90 ? parsed : 30;
  const since = new Date(Date.now() - days * 86400 * 1000).toISOString();

  const supabase = createSupabaseAdminClient();
  const [seriesRes, productsRes, eventsRes] = await Promise.all([
    supabase.rpc("get_analytics_series", { p_days: days, p_product_id: null }),
    supabase
      .from("products")
      .select("id, product_code, name, product_type, qr_scan_count, nfc_tap_count")
      .order("qr_scan_count", { ascending: false }),
    supabase
      .from("scan_events")
      .select("id, product_id, channel, scanned_at, device_type, os, browser, referrer, country")
      .gte("scanned_at", since)
      .order("scanned_at", { ascending: false })
      .limit(1000),
  ]);

  return (
    <AnalyticsClient
      days={days}
      series={(seriesRes.data ?? []) as AnalyticsSeriesPoint[]}
      products={(productsRes.data ?? []) as Product[]}
      events={(eventsRes.data ?? []) as ScanEvent[]}
    />
  );
}
