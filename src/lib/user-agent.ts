import crypto from "node:crypto";

export interface ParsedUserAgent {
  device_type: "mobile" | "tablet" | "desktop" | "bot" | "unknown";
  os: string;
  browser: string;
}

export function parseUserAgent(uaRaw: string | null): ParsedUserAgent {
  const ua = (uaRaw || "").toLowerCase();
  if (!ua) return { device_type: "unknown", os: "Unknown", browser: "Unknown" };

  if (/bot|crawler|spider|preview|whatsapp|facebookexternalhit|telegrambot|slackbot/.test(ua)) {
    return { device_type: "bot", os: "Bot", browser: "Preview" };
  }

  let device_type: ParsedUserAgent["device_type"] = "desktop";
  if (/ipad|tablet|kindle|playbook/.test(ua)) {
    device_type = "tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone/.test(ua)) {
    device_type = "mobile";
  } else if (/android/.test(ua)) {
    device_type = "tablet";
  }

  let os = "Other";
  if (/iphone|ipad|ipod/.test(ua)) os = "iOS";
  else if (/android/.test(ua)) os = "Android";
  else if (/windows/.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/.test(ua)) os = "macOS";
  else if (/linux/.test(ua)) os = "Linux";

  let browser = "Other";
  if (/edg\//.test(ua)) browser = "Edge";
  else if (/opr\/|opera/.test(ua)) browser = "Opera";
  else if (/chrome|crios/.test(ua) && !/edg\//.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/.test(ua)) browser = "Firefox";
  else if (/safari/.test(ua) && !/chrome|crios/.test(ua)) browser = "Safari";

  return { device_type, os, browser };
}

/**
 * Generates a daily-rotating privacy-safe visitor hash (no raw IP stored).
 */
export function hashVisitor(ip: string | null, ua: string | null): string {
  const salt = process.env.ANALYTICS_HASH_SALT || "tapsync-default-salt";
  const dayBucket = new Date().toISOString().slice(0, 10);
  const raw = `${dayBucket}|${ip || "anon"}|${ua || "ua"}|${salt}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24);
}
