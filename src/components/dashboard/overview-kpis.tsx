"use client";

import * as React from "react";
import Link from "next/link";
import {
  TrendingUp,
  Wallet,
  QrCode,
  Nfc,
  CheckCircle2,
  Package,
  Printer,
  Users,
} from "lucide-react";
import { AnimatedNumber, Card } from "@/components/ui/primitives";

function MiniSparkline({
  values,
  color,
}: {
  values: number[];
  color: string;
}) {
  const safe = values.length > 1 ? values : [0, 0, 0, 0];
  const max = Math.max(1, ...safe);
  const w = 88;
  const h = 28;
  const pts = safe
    .map((v, i) => {
      const x = (i / Math.max(1, safe.length - 1)) * w;
      const y = h - (v / max) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible opacity-85">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function OverviewKpiGrid({
  currencySymbol,
  totalRevenue,
  totalProfit,
  pendingDues,
  totalCollected,
  totalQrScans,
  totalNfcTaps,
  activeProducts,
  totalProducts,
  qrSpark,
  nfcSpark,
}: {
  currencySymbol: string;
  totalRevenue: number;
  totalProfit: number;
  pendingDues: number;
  totalCollected: number;
  totalQrScans: number;
  totalNfcTaps: number;
  activeProducts: number;
  totalProducts: number;
  qrSpark: number[];
  nfcSpark: number[];
}) {
  const marginPct = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

  const cards = [
    {
      label: "Total Revenue",
      value: totalRevenue,
      prefix: currencySymbol,
      sub: `Profit ${currencySymbol}${totalProfit.toLocaleString("en-IN")} (${marginPct}%)`,
      icon: TrendingUp,
      color: "#4a6b5d",
      accent: "text-[#4a6b5d] dark:text-[#8cb09f] bg-[#e9f0ea] dark:bg-[#8cb09f]/15 border-[#4a6b5d]/15",
      href: "/products",
      spark: [Math.max(0, totalRevenue * 0.3), totalRevenue * 0.48, totalRevenue * 0.65, totalRevenue * 0.8, totalRevenue],
    },
    {
      label: "Pending Dues",
      value: pendingDues,
      prefix: currencySymbol,
      sub: `${currencySymbol}${totalCollected.toLocaleString("en-IN")} collected`,
      icon: Wallet,
      color: "#a67838",
      accent: "text-[#9c6f30] dark:text-[#d4ad70] bg-[#f6eee0] dark:bg-[#d4ad70]/15 border-[#a67838]/20",
      href: "/products",
      spark: [totalCollected * 0.5, totalCollected * 0.8, Math.max(0, pendingDues * 1.1), pendingDues],
    },
    {
      label: "QR Scans",
      value: totalQrScans,
      prefix: "",
      sub: `${activeProducts}/${totalProducts} active tags`,
      icon: QrCode,
      color: "#5e724a",
      accent: "text-[#5e724a] dark:text-[#a7bb8f] bg-[#eef2e8] dark:bg-[#a7bb8f]/15 border-[#5e724a]/15",
      href: "/analytics",
      spark: qrSpark,
    },
    {
      label: "NFC Taps",
      value: totalNfcTaps,
      prefix: "",
      sub: `${(totalQrScans + totalNfcTaps).toLocaleString("en-IN")} total interactions`,
      icon: Nfc,
      color: "#4b6584",
      accent: "text-[#4b6584] dark:text-[#95b1cf] bg-[#ebf0f5] dark:bg-[#95b1cf]/15 border-[#4b6584]/15",
      href: "/analytics",
      spark: nfcSpark,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <Link key={kpi.label} href={kpi.href} className="block group">
            <Card interactive className="relative overflow-hidden p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">{kpi.label}</span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-xl border ${kpi.accent}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </div>
              </div>

              <div className="mt-3 flex items-end justify-between gap-2">
                <div className="text-2xl font-semibold tracking-tight text-foreground">
                  <AnimatedNumber value={kpi.value} prefix={kpi.prefix} />
                </div>
                <MiniSparkline values={kpi.spark} color={kpi.color} />
              </div>

              <div className="mt-2 text-xs text-muted tabular-nums">{kpi.sub}</div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export function FulfillmentPipeline({
  total,
  nfcWritten,
  qrPrinted,
  assigned,
  delivered,
}: {
  total: number;
  nfcWritten: number;
  qrPrinted: number;
  assigned: number;
  delivered: number;
}) {
  const denom = Math.max(1, total);
  const steps = [
    { label: "Created", count: total, icon: Package, color: "bg-slate-600 dark:bg-slate-400", href: "/products" },
    { label: "NFC Written", count: nfcWritten, icon: Nfc, color: "bg-blue-500", href: "/products" },
    { label: "QR Printed", count: qrPrinted, icon: Printer, color: "bg-teal-500", href: "/print-studio" },
    { label: "Assigned", count: assigned, icon: Users, color: "bg-amber-500", href: "/customers" },
    { label: "Delivered", count: delivered, icon: CheckCircle2, color: "bg-emerald-500", href: "/products" },
  ];

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Production Pipeline</h2>
          <p className="text-xs text-muted">
            Live fulfillment progress across all {total} physical smart unit{total === 1 ? "" : "s"}
          </p>
        </div>
        <Link href="/batches" className="text-xs font-medium text-accent hover:underline">
          Manage batches →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {steps.map((step) => {
          const pct = total > 0 ? Math.round((step.count / denom) * 100) : 0;
          const Icon = step.icon;
          return (
            <Link
              key={step.label}
              href={step.href}
              className="group rounded-xl border border-border bg-surface-muted/35 p-3 transition-colors hover:border-border-strong hover:bg-surface-muted/70"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-muted group-hover:text-foreground">
                  <Icon className="h-3.5 w-3.5" />
                  {step.label}
                </span>
                <span className="font-mono text-[10px] text-muted">{pct}%</span>
              </div>
              <div className="mt-2 text-lg font-semibold tabular-nums text-foreground">
                {step.count}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border/80">
                <div
                  style={{ width: `${pct}%` }}
                  className={`h-full rounded-full ${step.color}`}
                />
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
