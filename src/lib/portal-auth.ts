import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";

export const PORTAL_COOKIE_NAME = "tapsync_portal_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 365; // 365 days — stays signed in on device

export interface PortalSession {
  accountId: string;
  loginId: string;
  accountType: "card" | "customer";
  productId: string | null;
  customerId: string | null;
  displayName: string;
  exp: number;
}

function getSigningKey(): Buffer {
  const secret =
    process.env.PORTAL_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ANALYTICS_HASH_SALT ||
    "dev-only-insecure-fallback-change-me";
  // Domain-separated HMAC key so it never reuses the raw secret directly
  return crypto.createHmac("sha256", secret).update("tapsync-portal-session-v1").digest();
}

export function hashPortalPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPortalPassword(password: string, storedHash: string): boolean {
  try {
    const parts = storedHash.split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;
    const [, salt, hexHash] = parts;
    if (!salt || !hexHash) return false;
    const expected = Buffer.from(hexHash, "hex");
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function signPortalSession(payload: Omit<PortalSession, "exp">): string {
  const full: PortalSession = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningKey()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPortalToken(token: string | undefined): PortalSession | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSigningKey())
      .update(body)
      .digest();
    const actualSig = Buffer.from(sig, "base64url");
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PortalSession;
    if (!parsed.accountId || !parsed.loginId || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (parsed.accountType !== "card" && parsed.accountType !== "customer") return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getPortalSession(): Promise<PortalSession | null> {
  const store = await cookies();
  const token = store.get(PORTAL_COOKIE_NAME)?.value;
  return verifyPortalToken(token);
}

export async function setPortalSessionCookie(session: Omit<PortalSession, "exp">) {
  const store = await cookies();
  const token = signPortalSession(session);
  store.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SEC,
  });
}

export async function clearPortalSessionCookie() {
  const store = await cookies();
  const baseOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  };
  store.set(PORTAL_COOKIE_NAME, "", { ...baseOpts, path: "/" });
  // Also clear legacy /portal-scoped cookie if present
  store.set(PORTAL_COOKIE_NAME, "", { ...baseOpts, path: "/portal" });
}

export function normalizeLoginId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._@-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

export function generatePortalPassword(length = 8): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}
