import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashVisitor, parseUserAgent } from "@/lib/user-agent";
import { sanitizeRedirectUrl } from "@/lib/validators";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Expires", "0");
    return res;
  };

  if (!cleanCode || cleanCode.length > 32) {
    return fallback("not-found");
  }

  try {
    const ua = request.headers.get("user-agent");
    const referrer = request.headers.get("referer");
    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip = forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
    const country =
      request.headers.get("x-vercel-ip-country") ||
      request.headers.get("cf-ipcountry") ||
      null;

    const parsed = parseUserAgent(ua);
    const visitorHash = parsed.device_type === "bot" ? null : hashVisitor(ip, ua);

    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc("resolve_and_log_scan", {
      p_code: cleanCode,
      p_channel: channel,
      p_device_type: parsed.device_type,
      p_os: parsed.os,
      p_browser: parsed.browser,
      p_referrer: referrer,
      p_visitor_hash: visitorHash,
      p_country: country,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return fallback("not-found");
    }

    const row = data[0] as {
      outcome: string;
      target_url: string | null;
    };

    if (row.outcome === "paused") return fallback("paused");
    if (row.outcome === "unassigned") return fallback("unassigned");
    if (row.outcome !== "redirect" || !row.target_url) return fallback("not-found");

    const safeTarget = sanitizeRedirectUrl(row.target_url);
    if (!safeTarget) return fallback("unassigned");

    // 307 Temporary Redirect + no-store ensures instant destination updates on next scan/tap
    const response = NextResponse.redirect(safeTarget, { status: 307 });
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    response.headers.set("Pragma", "no-cache");
    response.headers.set("Expires", "0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  } catch {
    return fallback("not-found");
  }
}
