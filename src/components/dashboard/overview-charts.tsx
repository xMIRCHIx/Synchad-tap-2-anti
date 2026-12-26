"use client";

import * as React from "react";
import {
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
  borderRadius: "14px",
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--foreground)",
  boxShadow: "0 12px 28px rgba(16, 24, 40, 0.12)",
};

/**
 * Donezo-style Rounded Pill Column Chart with Diagonal-Hatch inactive bars & Solid Emerald active bars!
 */
export function InteractionsChart({ data }: { data: AnalyticsSeriesPoint[] }) {
  const formatted = React.useMemo(() => {
    const slice = data.slice(-14);
    return slice.map((d) => {
      const total = Number(d.qr_scans || 0) + Number(d.nfc_taps || 0);
      return {
        ...d,
        total,
        label: (() => {
          try {
            return format(parseISO(d.day), "d MMM");
          } catch {
            return d.day;
          }
        })(),
      };
    });
  }, [data]);

  const maxVal = React.useMemo(
    () => Math.max(1, ...formatted.map((d) => d.total)),
    [formatted]
  );

  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formatted} margin={{ top: 10, right: 8, left: -20, bottom: 0 }} barGap={6}>
          <defs>
            <pattern
              id="donezoHatch"
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="8" height="8" fill="var(--accent-soft)" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="8"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeOpacity="0.32"
              />
            </pattern>
            <linearGradient id="donezoGreenPill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1f8a58" />
              <stop offset="100%" stopColor="#125e3a" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fontWeight: 500, fill: "var(--muted)" }}
            minTickGap={14}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--muted)" }}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            cursor={{ fill: "var(--surface-muted)", radius: 12, opacity: 0.5 }}
          />
          <Bar
            dataKey="qr_scans"
            name="QR Scans"
            radius={[999, 999, 999, 999]}
            barSize={18}
            isAnimationActive={false}
          >
            {formatted.map((entry, index) => {
              const isPeak = entry.total > 0 && entry.total >= maxVal * 0.65;
              const hasActivity = entry.qr_scans > 0;
              return (
                <Cell
                  key={index}
                  fill={
                    isPeak
                      ? "url(#donezoGreenPill)"
                      : hasActivity
                        ? "#52b788"
                        : "url(#donezoHatch)"
                  }
                />
              );
            })}
          </Bar>
          <Bar
            dataKey="nfc_taps"
            name="NFC Taps"
            radius={[999, 999, 999, 999]}
            barSize={18}
            fill="url(#donezoHatch)"
            isAnimationActive={false}
          >
            {formatted.map((entry, index) => (
              <Cell
                key={index}
                fill={entry.nfc_taps > 0 ? "#0f4c30" : "url(#donezoHatch)"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Donezo Semi-Circle Gauge Donut ("Project Progress 41%" style)
 */
export function ChannelSplitChart({
  qrScans,
  nfcTaps,
}: {
  qrScans: number;
  nfcTaps: number;
}) {
  const total = qrScans + nfcTaps;
  const qrPct = total > 0 ? Math.round((qrScans / total) * 100) : 0;
  const nfcPct = total > 0 ? 100 - qrPct : 0;

  const data =
    total > 0
      ? [
          { name: "QR Scans", value: qrScans, color: "#146c43" },
          { name: "NFC Taps", value: nfcTaps, color: "#52b788" },
        ]
      : [{ name: "Waiting", value: 1, color: "var(--border)" }];

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[145px] w-[230px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              startAngle={180}
              endAngle={0}
              cx="50%"
              cy="86%"
              innerRadius={64}
              outerRadius={92}
              paddingAngle={total > 0 ? 3 : 0}
              cornerRadius={total > 0 ? 10 : 0}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center">
          <span className="text-[28px] font-bold leading-none tracking-tight tabular-nums text-foreground">
            {total.toLocaleString("en-IN")}
          </span>
          <span className="mt-1 text-[11px] font-medium text-muted">
            Total Scans &amp; Taps
          </span>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-center gap-5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-muted">
          <span className="h-2.5 w-2.5 rounded-full bg-[#146c43]" />
          QR ({qrPct}%)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-muted">
          <span className="h-2.5 w-2.5 rounded-full bg-[#52b788]" />
          NFC ({nfcPct}%)
        </span>
      </div>
    </div>
  );
}

const CATEGORY_COLORS = [
  "#146c43",
  "#2d9364",
  "#52b788",
  "#2563eb",
  "#d97706",
  "#0f766e",
  "#64748b",
];

export function ProductTypeBarChart({
  data,
}: {
  data: { label: string; count: number; scans: number }[];
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-2xl border border-dashed border-border text-xs text-muted">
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
            tick={{ fontSize: 11, fontWeight: 600, fill: "var(--foreground)" }}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--surface-muted)", opacity: 0.5 }} />
          <Bar dataKey="count" name="Units" radius={[999, 999, 999, 999]} barSize={16} isAnimationActive={false}>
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
          <Bar dataKey="qr_scans" name="QR Scans" fill="#146c43" radius={[999, 999, 999, 999]} barSize={14} isAnimationActive={false} />
          <Bar dataKey="nfc_taps" name="NFC Taps" fill="#52b788" radius={[999, 999, 999, 999]} barSize={14} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
