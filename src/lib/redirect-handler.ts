import { after, NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashVisitor, parseUserAgent } from "@/lib/user-agent";
import { sanitizeRedirectUrl } from "@/lib/validators";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface CachedResolution {
  outcome: "redirect" | "paused" | "unassigned" | "not_found";
  target_url: string | null;
  exp: number;
}

// Short warm-instance cache so repeat NFC taps / QR scans redirect in ~1-5ms
// (immediately invalidated by Server Actions on URL edit/pause/delete).
const REDIRECT_CACHE_TTL_MS = 20_000;
const g = globalThis as typeof globalThis & {
  __tapsyncRedirectCache?: Map<string, CachedResolution>;
};
if (!g.__tapsyncRedirectCache) {
  g.__tapsyncRedirectCache = new Map();
}

export function invalidateRedirectCache(code?: string) {
  if (!g.__tapsyncRedirectCache) return;
  if (!code) {
    g.__tapsyncRedirectCache.clear();
    return;
  }
  const clean = code.trim().toLowerCase();
  g.__tapsyncRedirectCache.delete(`qr:${clean}`);
  g.__tapsyncRedirectCache.delete(`nfc:${clean}`);
}

function setNoStoreHeaders(res: NextResponse) {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.headers.set("Pragma", "no-cache");
  res.headers.set("Expires", "0");
  return res;
}

async function resolveFastReadOnly(
  cleanCode: string,
  channel: "qr" | "nfc"
): Promise<{ outcome: CachedResolution["outcome"]; target_url: string | null }> {
  const column = channel === "qr" ? "qr_short_code" : "nfc_short_code";
  const supabase = createSupabaseAdminClient();

  const { data, error } = await supabase
    .from("products")
    .select("status, use_separate_urls, destination_url, qr_url, nfc_url")
    .eq(column, cleanCode)
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return { outcome: "not_found", target_url: null };
  }

  if (data.status !== "active") {
    return { outcome: "paused", target_url: null };
  }

  let rawTarget: string | null = null;
  if (data.use_separate_urls) {
    rawTarget =
      channel === "qr"
        ? data.qr_url?.trim() || null
        : data.nfc_url?.trim() || null;
    if (!rawTarget) {
      rawTarget = data.destination_url?.trim() || null;
    }
  } else {
    rawTarget = data.destination_url?.trim() || null;
  }

  if (!rawTarget) {
    return { outcome: "unassigned", target_url: null };
  }

  const safeTarget = sanitizeRedirectUrl(rawTarget);
  if (!safeTarget) {
    return { outcome: "unassigned", target_url: null };
  }

  return { outcome: "redirect", target_url: safeTarget };
}

export async function handleChannelRedirect(
  request: NextRequest,
  code: string,
  channel: "qr" | "nfc"
) {
  const cleanCode = code.trim().toLowerCase();
  const baseUrl =
    process.env.REDIRECT_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    request.nextUrl.origin;

  const fallback = (status: "paused" | "unassigned" | "not-found") => {
    const res = NextResponse.redirect(new URL(`/s/${status}`, baseUrl), { status: 307 });
    return setNoStoreHeaders(res);
  };

  if (!cleanCode || cleanCode.length > 32) {
    return fallback("not-found");
  }

  try {
    const cacheKey = `${channel}:${cleanCode}`;
    const now = Date.now();
    const cached = g.__tapsyncRedirectCache?.get(cacheKey);

    let resolved: { outcome: CachedResolution["outcome"]; target_url: string | null };
    if (cached && cached.exp > now) {
      resolved = { outcome: cached.outcome, target_url: cached.target_url };
    } else {
      // Fast read-only indexed lookup (zero DB write locks before sending HTTP 307!)
      resolved = await resolveFastReadOnly(cleanCode, channel);
      if (resolved.outcome !== "not_found") {
        // Keep cache bounded on long-lived instances
        if ((g.__tapsyncRedirectCache?.size ?? 0) > 5000) {
          g.__tapsyncRedirectCache?.clear();
        }
        g.__tapsyncRedirectCache?.set(cacheKey, {
          ...resolved,
          exp: now + REDIRECT_CACHE_TTL_MS,
        });
      }
    }

    if (resolved.outcome === "paused") return fallback("paused");
    if (resolved.outcome === "unassigned") return fallback("unassigned");
    if (resolved.outcome !== "redirect" || !resolved.target_url) return fallback("not-found");

    // Extract headers synchronously before returning response
    const ua = request.headers.get("user-agent");
    const referrer = request.headers.get("referer");
    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip = forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
    const country =
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      null;

    const parsed = parseUserAgent(ua);

    // Log analytics AFTER HTTP 307 redirect is already sent (zero user-facing delay!)
    if (parsed.device_type !== "bot") {
      const visitorHash = hashVisitor(ip, ua);
      after(async () => {
        try {
          const supabase = createSupabaseAdminClient();
          await supabase.rpc("resolve_and_log_scan", {
            p_code: cleanCode,
            p_channel: channel,
            p_device_type: parsed.device_type,
            p_os: parsed.os,
            p_browser: parsed.browser,
            p_referrer: referrer,
            p_visitor_hash: visitorHash,
            p_country: country,
          });
        } catch {
          // Never interrupt user redirects if analytics logging fails transiently
        }
      });
    }

    // HTTP 307 Temporary Redirect + no-store ensures instant destination swaps on next tap/scan
    const response = NextResponse.redirect(resolved.target_url, { status: 307 });
    setNoStoreHeaders(response);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  } catch {
    return fallback("not-found");
  }
}
