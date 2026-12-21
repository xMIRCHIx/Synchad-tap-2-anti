import Link from "next/link";
import {
  QrCode,
  Nfc,
  Plus,
  Layers,
  Printer,
  ArrowUpRight,
  Clock,
  Activity,
} from "lucide-react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspaceSettings } from "@/lib/supabase/auth";
import { Card, Badge } from "@/components/ui/primitives";
import {
  InteractionsChart,
  ChannelSplitChart,
  ProductTypeBarChart,
} from "@/components/dashboard/overview-charts";
import {
  OverviewKpiGrid,
  FulfillmentPipeline,
} from "@/components/dashboard/overview-kpis";
import {
  formatCurrency,
  formatNumber,
  formatRelativeTime,
} from "@/lib/utils";
import { PRODUCT_TYPES, getProductTypeMeta } from "@/lib/constants";
import type { AnalyticsSeriesPoint, Product, ScanEvent } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const supabase = createSupabaseAdminClient();
  const settings = await getWorkspaceSettings();

  const [productsRes, seriesRes, eventsRes] = await Promise.all([
    supabase
      .from("products")
      .select("*, customers(id, name, business_name)")
      .order("created_at", { ascending: false }),
    supabase.rpc("get_analytics_series", { p_days: 30, p_product_id: null }),
    supabase
      .from("scan_events")
      .select("*, products(id, product_code, name)")
      .order("scanned_at", { ascending: false })
      .limit(8),
  ]);

  const products = (productsRes.data ?? []) as Product[];
  const series = (seriesRes.data ?? []) as AnalyticsSeriesPoint[];
  const recentEvents = (eventsRes.data ?? []) as ScanEvent[];

  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.status === "active").length;
  const totalQrScans = products.reduce((s, p) => s + Number(p.qr_scan_count || 0), 0);
  const totalNfcTaps = products.reduce((s, p) => s + Number(p.nfc_tap_count || 0), 0);
  const totalRevenue = products.reduce((s, p) => s + Number(p.selling_price || 0), 0);
  const totalCost = products.reduce((s, p) => s + Number(p.cost_price || 0), 0);
  const totalProfit = totalRevenue - totalCost;
  const totalCollected = products.reduce((s, p) => s + Number(p.amount_paid || 0), 0);
  const pendingDues = Math.max(0, totalRevenue - totalCollected);

  const nfcWrittenCount = products.filter((p) => p.nfc_written).length;
  const qrPrintedCount = products.filter((p) => p.qr_printed).length;
  const assignedCount = products.filter((p) => p.customer_id !== null).length;
  const deliveredCount = products.filter((p) => p.delivered).length;

  const qrSpark = series.slice(-10).map((s) => Number(s.qr_scans || 0));
  const nfcSpark = series.slice(-10).map((s) => Number(s.nfc_taps || 0));

  const categoryData = PRODUCT_TYPES.map((t) => {
    const matched = products.filter((p) => p.product_type === t.value);
    return {
      label: t.shortLabel,
      count: matched.length,
      scans: matched.reduce(
        (s, p) => s + Number(p.qr_scan_count || 0) + Number(p.nfc_tap_count || 0),
        0
      ),
    };
  })
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count);

  const topProducts = [...products]
    .sort(
      (a, b) =>
        Number(b.qr_scan_count) +
        Number(b.nfc_tap_count) -
        (Number(a.qr_scan_count) + Number(a.nfc_tap_count))
    )
    .slice(0, 5);

  const costPct = totalRevenue > 0 ? Math.min(100, Math.round((totalCost / totalRevenue) * 100)) : 0;
  const profitPct = Math.max(0, 100 - costPct);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Overview
          </h1>
          <p className="mt-1 text-sm text-muted">
            Live performance across your NFC tags, dynamic QR codes, and orders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/print-studio"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-surface-muted active:scale-[0.97]"
          >
            <Printer className="h-4 w-4 text-muted" />
            Print Studio
          </Link>
          <Link
            href="/batches"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-surface-muted active:scale-[0.97]"
          >
            <Layers className="h-4 w-4 text-muted" />
            Bulk Generate
          </Link>
          <Link
            href="/products?new=1"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3.5 text-sm font-medium text-accent-ink shadow-sm transition hover:bg-accent-hover active:scale-[0.97]"
          >
            <Plus className="h-4 w-4" />
            New Product
          </Link>
        </div>
      </div>

      {/* Animated KPI Cards with Sparklines */}
      <OverviewKpiGrid
        currencySymbol={settings.currency_symbol}
        totalRevenue={totalRevenue}
        totalProfit={totalProfit}
        pendingDues={pendingDues}
        totalCollected={totalCollected}
        totalQrScans={totalQrScans}
        totalNfcTaps={totalNfcTaps}
        activeProducts={activeProducts}
        totalProducts={totalProducts}
        qrSpark={qrSpark}
        nfcSpark={nfcSpark}
      />

      {/* Interactive Production Pipeline */}
      <FulfillmentPipeline
        total={totalProducts}
        nfcWritten={nfcWrittenCount}
        qrPrinted={qrPrintedCount}
        assigned={assignedCount}
        delivered={deliveredCount}
      />

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Daily Interactions (Last 30 Days)
              </h2>
              <p className="text-xs text-muted">QR scans vs NFC taps in real time</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0d9488]" /> QR Scans
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#2563eb]" /> NFC Taps
              </span>
            </div>
          </div>
          <InteractionsChart data={series} />
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Channel Split</h2>
            <p className="mb-4 text-xs text-muted">Share of QR scans vs NFC taps</p>
            <ChannelSplitChart qrScans={totalQrScans} nfcTaps={totalNfcTaps} />
          </div>

          {/* Graphical Cost vs Profit Bar */}
          <div className="mt-5 border-t border-border pt-4">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-muted">Cost vs Margin</span>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {profitPct}% margin
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full bg-slate-500/70 transition-all duration-500"
                style={{ width: `${costPct}%` }}
                title={`Cost: ${formatCurrency(totalCost, settings.currency_symbol, settings.currency_code)}`}
              />
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${totalRevenue > 0 ? profitPct : 0}%` }}
                title={`Profit: ${formatCurrency(totalProfit, settings.currency_symbol, settings.currency_code)}`}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] tabular-nums text-muted">
              <span>
                Cost {formatCurrency(totalCost, settings.currency_symbol, settings.currency_code)}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                +{formatCurrency(totalProfit, settings.currency_symbol, settings.currency_code)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Category Breakdown + Top Products + Live Activity */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="p-5 xl:col-span-4">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-foreground">Product Mix</h2>
            <p className="text-xs text-muted">Units created by category</p>
          </div>
          <ProductTypeBarChart data={categoryData} />
        </Card>

        <Card className="p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Top Performing</h2>
              <p className="text-xs text-muted">Ranked by combined scans &amp; taps</p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {topProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center">
              <QrCode className="mx-auto mb-2.5 h-7 w-7 text-muted/60" />
              <p className="text-sm font-medium text-foreground">No products yet</p>
              <p className="mt-1 text-xs text-muted">
                Create your first smart product or generate 40 stickers at once.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Link
                  href="/products?new=1"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-accent-ink"
                >
                  <Plus className="h-3.5 w-3.5" /> Create
                </Link>
                <Link
                  href="/batches"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground"
                >
                  <Layers className="h-3.5 w-3.5" /> Bulk 40x
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {topProducts.map((p) => {
                const meta = getProductTypeMeta(p.product_type);
                const total = Number(p.qr_scan_count) + Number(p.nfc_tap_count);
                return (
                  <Link
                    key={p.id}
                    href={`/products/${p.id}`}
                    className="group -mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-muted/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-muted group-hover:text-accent">
                          {p.product_code}
                        </span>
                        <span className="truncate text-xs font-medium text-foreground">
                          {p.name}
                        </span>
                        <Badge className={meta.badgeClass}>{meta.shortLabel}</Badge>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-muted">
                        {p.customers?.business_name || p.customers?.name || "Unassigned stock"}
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div className="text-sm font-semibold text-foreground">
                        {formatNumber(total)}
                      </div>
                      <div className="text-[10px] text-muted">
                        <span className="text-qr">{p.qr_scan_count}</span>
                        {" / "}
                        <span className="text-nfc">{p.nfc_tap_count}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-5 xl:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                Live Activity
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              </h2>
              <p className="text-xs text-muted">Latest scans &amp; taps</p>
            </div>
            <Activity className="h-4 w-4 text-muted" />
          </div>

          {recentEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center">
              <Clock className="mx-auto mb-2 h-6 w-6 text-muted/60" />
              <p className="text-xs text-muted">
                Waiting for your first live scan or tap.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2.5 rounded-xl bg-surface-muted/45 p-2.5 transition-colors hover:bg-surface-muted"
                >
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      ev.channel === "nfc"
                        ? "bg-nfc-soft text-nfc"
                        : "bg-qr-soft text-qr"
                    }`}
                  >
                    {ev.channel === "nfc" ? (
                      <Nfc className="h-3.5 w-3.5" />
                    ) : (
                      <QrCode className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-foreground">
                        {ev.products?.name || "Smart product"}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted">
                        {formatRelativeTime(ev.scanned_at)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {ev.channel === "nfc" ? "NFC Tap" : "QR Scan"} · {ev.os}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
