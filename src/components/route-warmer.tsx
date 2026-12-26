"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

const WARM_ROUTES = [
  "/",
  "/products",
  "/batches",
  "/designs",
  "/sheet-print",
  "/hubs",
  "/portal-admin",
  "/customers",
  "/analytics",
  "/print-studio",
  "/settings",
];

/**
 * Quietly preloads every dashboard route's FULL payload + data into Next.js
 * Client Router Cache right after initial app paint — sequentially (staggered)
 * so it never lags the first paint or hammers Supabase with parallel bursts.
 *
 * Once warmed, tapping ANY page is 0ms instant with zero loading shimmer.
 */
export function RouteWarmer() {
  const router = useRouter();
  const pathname = usePathname();
  const warmedRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    // Mark current page as already loaded
    warmedRef.current.add(pathname);

    // Respect Data Saver mode on mobile connections
    const conn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;

    let cancelled = false;
    const queue = WARM_ROUTES.filter((route) => !warmedRef.current.has(route));
    if (queue.length === 0) return;

    let timer: number | undefined;

    const warmNext = (index: number) => {
      if (cancelled || index >= queue.length) return;
      const route = queue[index];
      warmedRef.current.add(route);

      try {
        // `kind: "full"` preloads actual server-rendered page data into Router Cache
        router.prefetch(route, {
          kind: "full",
          onInvalidate: () => {
            warmedRef.current.delete(route);
          },
        });
      } catch {
        // Non-fatal: will simply load on click if prefetch fails transiently
        warmedRef.current.delete(route);
      }

      // Gentle 350ms stagger avoids competing with user taps or saturating mobile bandwidth
      timer = window.setTimeout(() => warmNext(index + 1), 350);
    };

    // Wait so initial landing screen finishes painting & responding smoothly first
    const startTimer = window.setTimeout(() => warmNext(0), 800);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (timer) window.clearTimeout(timer);
    };
  }, [router, pathname]);

  return null;
}
