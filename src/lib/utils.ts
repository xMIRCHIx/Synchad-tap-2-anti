import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, symbol = "₹", code = "INR") {
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  try {
    return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: num % 1 === 0 ? 0 : 2,
    }).format(num);
  } catch {
    return `${symbol}${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  }
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-IN").format(Number(value) || 0);
}

export function getPublicBaseUrl() {
  const envUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
  return envUrl.replace(/\/+$/, "");
}

export function buildQrLink(shortCode: string, baseUrl?: string) {
  return `${(baseUrl || getPublicBaseUrl()).replace(/\/+$/, "")}/q/${shortCode}`;
}

export function buildNfcLink(shortCode: string, baseUrl?: string) {
  return `${(baseUrl || getPublicBaseUrl()).replace(/\/+$/, "")}/n/${shortCode}`;
}

/**
 * Estimates NDEF URI record byte size for NFC chip compatibility checks.
 * NDEF URI prefix compression saves ~7-11 bytes for http:// and https:// URLs.
 */
export function estimateNdefBytes(url: string): {
  bytes: number;
  fitsNtag213: boolean;
  fitsNtag215: boolean;
  fitsNtag216: boolean;
} {
  let payload = url.trim();
  // Prefix codes: 0x03 http://, 0x04 https://, 0x01 http://www., 0x02 https://www.
  let saved = 0;
  if (payload.startsWith("https://www.")) {
    saved = 12;
  } else if (payload.startsWith("http://www.")) {
    saved = 11;
  } else if (payload.startsWith("https://")) {
    saved = 8;
  } else if (payload.startsWith("http://")) {
    saved = 7;
  }
  const utf8Len = new TextEncoder().encode(payload).length;
  // NDEF TLV wrapper (2-3) + record header (4-5) + URI ID code (1) + terminator (1)
  const bytes = Math.max(10, utf8Len - saved + 9);
  return {
    bytes,
    fitsNtag213: bytes <= 137,
    fitsNtag215: bytes <= 492,
    fitsNtag216: bytes <= 868,
  };
}

export function unitToPixels(value: number, unit: "in" | "mm" | "cm", dpi: number): number {
  let inches = value;
  if (unit === "mm") inches = value / 25.4;
  if (unit === "cm") inches = value / 2.54;
  return Math.max(100, Math.round(inches * dpi));
}

export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) return "Never";
  const date = new Date(isoDate);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
