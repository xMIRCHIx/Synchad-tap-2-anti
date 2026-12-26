"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Nfc,
  Package,
  Printer,
  TrendingUp,
  Users,
} from "lucide-react";
import { AnimatedNumber, Card } from "@/components/ui/primitives";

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
  qrSpark?: number[];
  nfcSpark?: number[];
}) {
  const marginPct = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

  const cards = [
    {
      label: "Total Revenue",
      value: totalRevenue,
      prefix: currencySymbol,
      badge: `${marginPct}%`,
      sub: `Profit ${currencySymbol}${totalProfit.toLocaleString("en-IN")}`,
      href: "/products",
      hero: true,
    },
    {
      label: "QR Code Scans",
      value: totalQrScans,
      prefix: "",
      badge: `${activeProducts}/${totalProducts}`,
      sub: "Active physical stands",
      href: "/analytics",
      hero: false,
    },
    {
      label: "NFC Chip Taps",
      value: totalNfcTaps,
      prefix: "",
      badge: "Live",
      sub: `${(totalQrScans + totalNfcTaps).toLocaleString("en-IN")} combined interactions`,
      href: "/analytics",
      hero: false,
    },
    {
      label: "Pending Dues",
      value: pendingDues,
      prefix: currencySymbol,
      badge: null,
      sub: `${currencySymbol}${totalCollected.toLocaleString("en-IN")} collected`,
      href: "/customers",
      hero: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((kpi) => {
        if (kpi.hero) {
          return (
            <Link key={kpi.label} href={kpi.href} className="block group">
              <div className="bento-hero card-interactive relative overflow-hidden rounded-[24px] p-5.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-medium text-white/90">
                    {kpi.label}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111827] shadow-xs transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                </div>

                <div className="mt-4 text-[34px] font-bold leading-none tracking-tight text-white tabular-nums">
                  <AnimatedNumber value={kpi.value} prefix={kpi.prefix} />
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-white/85">
                  {kpi.badge && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/25 bg-white/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-white">
                      <TrendingUp className="h-2.5 w-2.5" />
                      {kpi.badge}
                    </span>
                  )}
                  <span className="truncate">{kpi.sub}</span>
                </div>
              </div>
            </Link>
          );
        }

        return (
          <Link key={kpi.label} href={kpi.href} className="block group">
            <Card interactive className="relative overflow-hidden p-5.5">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-foreground">
                  {kpi.label}
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-border-strong bg-surface text-foreground transition-all duration-200 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                </span>
              </div>

              <div className="mt-4 text-[34px] font-bold leading-none tracking-tight text-foreground tabular-nums">
                <AnimatedNumber value={kpi.value} prefix={kpi.prefix} />
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-muted">
                {kpi.badge && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-semibold text-accent">
                    {kpi.badge}
                  </span>
                )}
                <span className="truncate">{kpi.sub}</span>
              </div>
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
    { label: "Created", count: total, icon: Package, solid: true, href: "/products" },
    { label: "NFC Written", count: nfcWritten, icon: Nfc, solid: false, href: "/products" },
    { label: "QR Printed", count: qrPrinted, icon: Printer, solid: true, href: "/sheet-print" },
    { label: "Assigned", count: assigned, icon: Users, solid: false, href: "/customers" },
    { label: "Delivered", count: delivered, icon: CheckCircle2, solid: true, href: "/products" },
  ];

  return (
    <Card className="p-5.5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-bold tracking-tight text-foreground">
            Fulfillment Progress
          </h2>
          <p className="text-xs text-muted">
            Track physical card production across all {total} smart unit{total === 1 ? "" : "s"}
          </p>
        </div>
        <Link
          href="/batches"
          className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-xs font-semibold text-foreground hover:bg-surface-muted"
        >
          + Bulk Batch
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
              className="group rounded-2xl border border-border bg-surface-muted/45 p-3.5 transition-all hover:border-border-strong hover:bg-surface-muted"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Icon className="h-3.5 w-3.5 text-accent" />
                  {step.label}
                </span>
                <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-muted">
                  {pct}%
                </span>
              </div>
              <div className="mt-2.5 text-2xl font-bold tabular-nums text-foreground">
                {step.count}
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-border">
                <div
                  style={{ width: `${pct}%` }}
                  className={
                    step.solid
                      ? "h-full rounded-full bg-accent transition-all"
                      : "h-full rounded-full bg-[#2ebd7f] transition-all"
                  }
                />
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
