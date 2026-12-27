import type { SupabaseClient } from "@supabase/supabase-js";

type GetClaimsOptions = NonNullable<Parameters<SupabaseClient["auth"]["getClaims"]>[1]>;
export type CachedJwks = NonNullable<GetClaimsOptions["jwks"]>;

// Cache project JWKS for 1 hour per warm server/edge instance so `supabase.auth.getClaims()`
// verifies ES256/RS256 tokens locally via WebCrypto in <0.2ms with ZERO network round-trips.
const JWKS_TTL_MS = 60 * 60 * 1000;

const g = globalThis as typeof globalThis & {
  __tapsyncJwksCache?: { jwks: CachedJwks; exp: number };
  __tapsyncJwksInflight?: Promise<CachedJwks | undefined>;
};

export async function getCachedSupabaseJwks(): Promise<CachedJwks | undefined> {
  const now = Date.now();
  if (g.__tapsyncJwksCache && g.__tapsyncJwksCache.exp > now) {
    return g.__tapsyncJwksCache.jwks;
  }

  if (g.__tapsyncJwksInflight) {
    return g.__tapsyncJwksInflight;
  }

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) return undefined;

  const promise = (async (): Promise<CachedJwks | undefined> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const url = `${baseUrl.replace(/\/$/, "")}/auth/v1/.well-known/jwks.json`;
      const res = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
        cache: "force-cache",
      });
      if (!res.ok) return g.__tapsyncJwksCache?.jwks;
      const json = (await res.json()) as CachedJwks;
      if (json && Array.isArray(json.keys) && json.keys.length > 0) {
        g.__tapsyncJwksCache = { jwks: json, exp: Date.now() + JWKS_TTL_MS };
        return json;
      }
      return undefined;
    } catch {
      // Fall back to stale JWKS if present, or undefined so GoTrueClient handles fallback
      return g.__tapsyncJwksCache?.jwks;
    } finally {
      clearTimeout(timeout);
      g.__tapsyncJwksInflight = undefined;
    }
  })();

  g.__tapsyncJwksInflight = promise;
  return promise;
}
