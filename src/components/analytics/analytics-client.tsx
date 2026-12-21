"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Smartphone, Globe, QrCode, Nfc } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import { Button, Card, Badge } from "@/components/ui/primitives";
import {
  InteractionsChart,
  ChannelSplitChart,
  ChannelBarChart,
} from "@/components/dashboard/overview-charts";
import { getProductTypeMeta } from "@/lib/constants";
import { formatNumber } from "@/lib/utils";
import type { AnalyticsSeriesPoint, Product, ScanEvent } from "@/types/database";

export function AnalyticsClient({
  days,
  series,
  products,
  events,
}: {
  days: number;
  series: AnalyticsSeriesPoint[];
  products: Product[];
  events: ScanEvent[];
}) {
  const totalQr = series.reduce((s, p) => s + Number(p.qr_scans || 0), 0);
  const totalNfc = series.reduce((s, p) => s + Number(p.nfc_taps || 0), 0);
  const uniqueVisitors = series.reduce((s, p) => s + Number(p.unique_visitors || 0), 0);

  const osMap = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of events) {
      counts[ev.os || "Other"] = (counts[ev.os || "Other"] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [events]);

  const deviceMap = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of events) {
      counts[ev.device_type || "unknown"] = (counts[ev.device_type || "unknown"] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [events]);

  const topProducts = React.useMemo(
    () =>
      [...products]
        .sort(
          (a, b) =>
            Number(b.qr_scan_count) +
            Number(b.nfc_tap_count) -
            (Number(a.qr_scan_count) + Number(a.nfc_tap_count))
        )
        .slice(0, 10),
    [products]
  );

  function handleExportCsv() {
    const csv = Papa.unparse(
      series.map((s) => ({
        date: s.day,
        qr_scans: s.qr_scans,
        nfc_taps: s.nfc_taps,
        unique_visitors: s.unique_visitors,
      }))
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tapsync-analytics-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${days}-day analytics CSV`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-muted">
            Privacy-safe QR scan &amp; NFC tap telemetry across all smart products.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
            {[7, 30, 90].map((d) => (
              <Link
                key={d}
                href={`/analytics?days=${d}`}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  days === d
                    ? "bg-foreground text-background"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {d}d
              </Link>
            ))}
          </div>
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>QR Scans ({days}d)</span>
            <QrCode className="h-4 w-4 text-qr" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {formatNumber(totalQr)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>NFC Taps ({days}d)</span>
            <Nfc className="h-4 w-4 text-nfc" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {formatNumber(totalNfc)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Daily Unique Visitors ({days}d)</span>
            <Globe className="h-4 w-4 text-muted" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {formatNumber(uniqueVisitors)}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <h2 className="mb-1 text-sm font-semibold text-foreground">
            Daily Trend (Last {days} Days)
          </h2>
          <p className="mb-4 text-xs text-muted">Combined QR scan and NFC tap volume</p>
          <InteractionsChart data={series} />
        </Card>

        <Card className="p-5 space-y-5">
          <div>
            <h2 className="mb-3 text-sm font-semibold text-foreground">Channel Split</h2>
            <ChannelSplitChart qrScans={totalQr} nfcTaps={totalNfc} />
          </div>
          <div className="border-t border-border pt-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Smartphone className="h-3.5 w-3.5 text-muted" /> Devices &amp; OS
            </h3>
            {osMap.length === 0 ? (
              <p className="text-xs text-muted">No scan events in this range.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {osMap.map(([os, count]) => {
                  const pct = events.length > 0 ? Math.round((count / events.length) * 100) : 0;
                  return (
                    <div key={os} className="space-y-1">
                      <div className="flex justify-between tabular-nums">
                        <span className="text-foreground/85 font-medium">{os}</span>
                        <span className="font-mono text-muted">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-border/80">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 border-t border-border/60 flex flex-wrap gap-1.5">
                  {deviceMap.map(([dev, count]) => (
                    <Badge
                      key={dev}
                      className="border-border bg-surface-muted/60 text-muted capitalize"
                    >
                      {dev}: {count}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              QR vs NFC Daily Comparison (Last 14 Days)
            </h2>
            <p className="text-xs text-muted">Side-by-side daily channel volume</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0d9488]" /> QR Scans
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#2563eb]" /> NFC Taps
            </span>
          </div>
        </div>
        <ChannelBarChart data={series} />
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">Top Products (All Time)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-muted/50 text-[11px] uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3 text-right">QR Scans</th>
                <th className="px-3 py-3 text-right">NFC Taps</th>
                <th className="px-5 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {topProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-muted">
                    No products created yet.
                  </td>
                </tr>
              ) : (
                topProducts.map((p) => {
                  const meta = getProductTypeMeta(p.product_type);
                  return (
                    <tr key={p.id} className="hover:bg-surface-muted/30">
                      <td className="px-5 py-3">
                        <Link
                          href={`/products/${p.id}`}
                          className="font-medium text-foreground hover:text-accent"
                        >
                          <span className="mr-2 font-mono text-muted">{p.product_code}</span>
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <Badge className={meta.badgeClass}>{meta.shortLabel}</Badge>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-qr">
                        {formatNumber(p.qr_scan_count)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-nfc">
                        {formatNumber(p.nfc_tap_count)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatNumber(Number(p.qr_scan_count) + Number(p.nfc_tap_count))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
