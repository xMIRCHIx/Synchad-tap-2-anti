"use client";

import * as React from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  IndianRupee,
  QrCode,
  Smartphone,
} from "lucide-react";
import {
  HUB_THEMES,
  buildUpiPaymentLinks,
  type HubLayoutStyle,
  type HubLinkItem,
  type HubThemeId,
} from "@/lib/smart-hubs";

/**
 * Interactive UPI payment card for Smart Link Hubs:
 * - Android: "Open Any UPI App" (`upi://pay?...`) triggers system Open-with chooser
 * - iPhone + Android: direct GPay (`tez://`), PhonePe (`phonepe://`), Paytm (`paytmmp://`)
 * - 1-tap Copy UPI ID
 * - Optional uploaded UPI QR PNG/JPG shown cleanly for instant scan/save
 */
export function HubUpiCard({
  item,
  businessName,
  themeId,
  layoutStyle,
  featured = false,
  preview = false,
}: {
  item: HubLinkItem;
  businessName: string;
  themeId: HubThemeId;
  layoutStyle: HubLayoutStyle;
  featured?: boolean;
  preview?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const theme = HUB_THEMES[themeId] ?? HUB_THEMES.ivory;
  const upiLinks = React.useMemo(
    () => buildUpiPaymentLinks(item.url, businessName),
    [item.url, businessName]
  );
  const hasQrImg = Boolean(item.qr_image_url);

  async function copyUpiId() {
    if (!upiLinks?.pa) return;
    try {
      await navigator.clipboard.writeText(upiLinks.pa);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback ignored on restricted webviews
    }
  }

  const isBentoTile = layoutStyle === "bento" && !featured;

  return (
    <div className={isBentoTile ? "col-span-2" : "w-full"}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl p-3.5 text-left shadow-sm backdrop-blur-md transition-transform duration-150 active:scale-[0.985]"
        style={
          featured
            ? {
                background: theme.highlightBg,
                color: theme.highlightText,
                border: `1px solid ${theme.highlightBorder}`,
              }
            : {
                backgroundColor: theme.cardBg,
                border: `1px solid ${theme.cardBorder}`,
                color: theme.textPrimary,
              }
        }
      >
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm"
          style={
            featured
              ? { background: "rgba(255,255,255,0.16)", color: theme.highlightText }
              : { background: "#e0e7ff", color: "#3730a3" }
          }
        >
          <IndianRupee className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-semibold tracking-tight">
            {item.label}
          </div>
          <div
            className="truncate text-xs"
            style={{ color: featured ? undefined : theme.textMuted, opacity: featured ? 0.82 : 1 }}
          >
            {item.subtitle || (hasQrImg ? "Tap to pay or view QR" : "GPay · PhonePe · Paytm")}
          </div>
        </div>
        <ChevronDown
          className="h-4.5 w-4.5 shrink-0 transition-transform duration-200"
          style={{
            color: featured ? theme.highlightText : theme.textMuted,
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {open && (
        <div
          className="mt-2 space-y-3 rounded-2xl p-4 shadow-md backdrop-blur-md"
          style={{
            backgroundColor: theme.cardBg,
            border: `1px solid ${theme.cardBorder}`,
            color: theme.textPrimary,
          }}
        >
          {/* Optional Uploaded UPI QR PNG/JPG */}
          {hasQrImg && item.qr_image_url && (
            <div className="flex flex-col items-center rounded-xl bg-white p-3.5 shadow-inner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.qr_image_url}
                alt={`${businessName} UPI QR`}
                className="h-48 w-48 rounded-lg object-contain"
              />
              <a
                href={preview ? undefined : item.qr_image_url}
                download={preview ? undefined : `${(businessName || "shop").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-upi-qr.png`}
                target={preview ? undefined : "_blank"}
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white transition active:scale-95"
              >
                <Download className="h-3.5 w-3.5" /> Save / Open QR
              </a>
            </div>
          )}

          {/* Direct App Launchers (Android chooser + iOS/Android direct apps) */}
          {upiLinks ? (
            <div className="space-y-2">
              <a
                href={preview ? undefined : upiLinks.genericUrl}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition active:scale-[0.98]"
                style={{ background: "linear-gradient(135deg, #3730a3 0%, #4f46e5 100%)" }}
              >
                <Smartphone className="h-4 w-4" />
                Open Any UPI App (GPay / PhonePe / Paytm)
              </a>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={preview ? undefined : upiLinks.gpayUrl}
                  className="flex items-center justify-center rounded-xl border py-2 text-[11px] font-semibold transition active:scale-95"
                  style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                >
                  GPay
                </a>
                <a
                  href={preview ? undefined : upiLinks.phonepeUrl}
                  className="flex items-center justify-center rounded-xl border py-2 text-[11px] font-semibold transition active:scale-95"
                  style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                >
                  PhonePe
                </a>
                <a
                  href={preview ? undefined : upiLinks.paytmUrl}
                  className="flex items-center justify-center rounded-xl border py-2 text-[11px] font-semibold transition active:scale-95"
                  style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                >
                  Paytm
                </a>
              </div>

              {/* 1-tap Copy UPI ID */}
              <button
                type="button"
                onClick={copyUpiId}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition active:scale-[0.98]"
                style={{ borderColor: theme.cardBorder }}
              >
                <span className="truncate font-mono text-[11px] font-semibold">
                  {upiLinks.pa}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-500">
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" style={{ color: theme.textMuted }} />
                      <span style={{ color: theme.textMuted }}>Copy</span>
                    </>
                  )}
                </span>
              </button>
            </div>
          ) : !hasQrImg ? (
            <div
              className="flex items-center justify-center gap-2 py-2 text-center text-xs"
              style={{ color: theme.textMuted }}
            >
              <QrCode className="h-4 w-4" />
              Add a UPI ID or upload a QR image in Hub settings.
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
