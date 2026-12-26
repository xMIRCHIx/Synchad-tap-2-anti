"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format, parseISO } from "date-fns";
import type { AnalyticsSeriesPoint } from "@/types/database";

const TOOLTIP_STYLE = {
  backgroundColor: "var(--surface)",
  borderColor: "var(--border-strong)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "var(--foreground)",
  boxShadow: "0 12px 32px rgba(0,0,0,0.16)",
};

export function InteractionsChart({ data }: { data: AnalyticsSeriesPoint[] }) {
  const formatted = React.useMemo(
    () =>
      data.map((d) => ({
        ...d,
        label: (() => {
          try {
            return format(parseISO(d.day), "d MMM");
          } catch {
            return d.day;
          }
        })(),
      })),
    [data]
  );

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="qrGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4a6b5d" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#4a6b5d" stopOpacity={0.0} />
            </linearGradient>
            <linearGradient id="nfcGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4b6584" stopOpacity={0.24} />
              <stop offset="95%" stopColor="#4b6584" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
            minTickGap={22}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Area
            type="monotone"
            dataKey="qr_scans"
            name="QR Scans"
            stroke="#4a6b5d"
            strokeWidth={2.2}
            fill="url(#qrGrad)"
            isAnimationActive={false}
            activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface)" }}
          />
          <Area
            type="monotone"
            dataKey="nfc_taps"
            name="NFC Taps"
            stroke="#4b6584"
            strokeWidth={2.2}
            fill="url(#nfcGrad)"
            isAnimationActive={false}
            activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--surface)" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChannelSplitChart({
  qrScans,
  nfcTaps,
}: {
  qrScans: number;
  nfcTaps: number;
}) {
  const total = qrScans + nfcTaps;
  const data =
    total > 0
      ? [
          { name: "QR Scans", value: qrScans, color: "#4a6b5d" },
          { name: "NFC Taps", value: nfcTaps, color: "#4b6584" },
        ]
      : [{ name: "No data", value: 1, color: "var(--border)" }];

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[146px] w-[146px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              innerRadius={47}
              outerRadius={66}
              paddingAngle={total > 0 ? 4 : 0}
              cornerRadius={total > 0 ? 6 : 0}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-semibold tabular-nums text-foreground">
            {total.toLocaleString("en-IN")}
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted">
            Total
          </span>
        </div>
      </div>
      <div className="space-y-3 text-xs">
        <div>
          <div className="flex items-center gap-2 text-muted">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0d9488]" />
            QR Scans
          </div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
            {qrScans.toLocaleString("en-IN")}
            <span className="ml-1.5 text-xs font-normal text-muted">
              {total > 0 ? `${Math.round((qrScans / total) * 100)}%` : "0%"}
            </span>
          </div>
        </div>
        <div>
          <div className="flex items-center gap-2 text-muted">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563eb]" />
            NFC Taps
          </div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
            {nfcTaps.toLocaleString("en-IN")}
            <span className="ml-1.5 text-xs font-normal text-muted">
              {total > 0 ? `${Math.round((nfcTaps / total) * 100)}%` : "0%"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const CATEGORY_COLORS = [
  "#0d9488",
  "#2563eb",
  "#f59e0b",
  "#ec4899",
  "#10b981",
  "#0ea5e9",
  "#64748b",
];

export function ProductTypeBarChart({
  data,
}: {
  data: { label: string; count: number; scans: number }[];
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted">
        Add products to see category distribution.
      </div>
    );
  }

  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
          <XAxis
            type="number"
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={78}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--foreground)" }}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--surface-muted)", opacity: 0.5 }} />
          <Bar dataKey="count" name="Units" radius={[0, 8, 8, 0]} barSize={18} isAnimationActive={false}>
            {data.map((_, idx) => (
              <Cell key={idx} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChannelBarChart({ data }: { data: AnalyticsSeriesPoint[] }) {
  const formatted = React.useMemo(
    () =>
      data.slice(-14).map((d) => ({
        ...d,
        label: (() => {
          try {
            return format(parseISO(d.day), "d MMM");
          } catch {
            return d.day;
          }
        })(),
      })),
    [data]
  );

  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10, fill: "var(--muted)" }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--surface-muted)", opacity: 0.45 }} />
          <Bar dataKey="qr_scans" name="QR Scans" fill="#0d9488" radius={[5, 5, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="nfc_taps" name="NFC Taps" fill="#2563eb" radius={[5, 5, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
