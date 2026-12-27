import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getCachedSupabaseJwks } from "@/lib/supabase/jwks-cache";

const PUBLIC_PREFIXES = [
  "/q/",
  "/n/",
  "/s/",
  "/h/",
  "/r/",
  "/portal",
  "/login",
  "/_next/",
  "/favicon.ico",
  "/api/health",
  "/api/review-log",
  "/manifest.webmanifest",
  "/sw.js",
  "/offline.html",
  "/icons/",
  "/designs/",
];

const SESSION_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax" as const,
  maxAge: 60 * 60 * 24 * 400, // 400 days (browser max)
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Never touch public redirects, PWA files, or static assets
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  // Always strip any client-supplied internal header to prevent spoofing
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-tapsync-uid");

  const cookiesToApply: { name: string; value: string; options?: Record<string, unknown> }[] = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: SESSION_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            cookiesToApply.push({ name, value, options });
          });
        },
      },
    }
  );

  // Verify JWT claims locally via cached JWKS (<0.2ms WebCrypto, refreshes expired tokens automatically)
  const jwks = await getCachedSupabaseJwks();
  const { data } = await supabase.auth.getClaims(undefined, jwks ? { jwks } : undefined);
  const userId = data?.claims?.sub;

  if (!userId) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Forward verified userId so DashboardLayout skips a redundant second Auth round-trip
  requestHeaders.set("x-tapsync-uid", userId);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  cookiesToApply.forEach(({ name, value, options }) =>
    response.cookies.set(name, value, {
      ...options,
      ...SESSION_COOKIE_OPTIONS,
    })
  );

  return response;
}

export const config = {
  matcher: [
    "/((?!q/|n/|s/|h/|r/|portal|api/health|api/review-log|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/|designs/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
