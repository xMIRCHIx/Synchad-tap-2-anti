"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    if (error.message?.toLowerCase().includes("unauthorized")) {
      window.location.replace("/login");
    }
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Connection hiccup
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Could not load the latest data right now. Tap retry — your data is safe.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-1">
          <Button variant="primary" onClick={() => reset()}>
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground hover:bg-surface-muted"
          >
            <Home className="h-4 w-4" /> Home
          </Link>
        </div>
      </Card>
    </div>
  );
}
