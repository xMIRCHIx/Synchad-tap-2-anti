"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Nfc,
  Lock,
  Mail,
  ArrowRight,
  QrCode,
  Zap,
  ShieldCheck,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { toast } from "sonner";

function LoginForm() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const errorParam = searchParams.get("error");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [authStage, setAuthStage] = React.useState<"idle" | "signing-in" | "redirecting">("idle");

  const loading = authStage !== "idle";

  const targetPath = React.useMemo(
    () => (nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/"),
    [nextPath]
  );

  React.useEffect(() => {
    if (errorParam === "unauthorized") {
      toast.error("Your account is not in the admin allowlist yet.");
      return;
    }

    // Only check existing session when a Supabase auth cookie is actually present
    // (avoids wasting an auth lookup or caching a 307 redirect on logged-out visits)
    if (typeof document !== "undefined" && document.cookie.includes("sb-")) {
      const supabase = createSupabaseBrowserClient();
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setAuthStage("redirecting");
          window.location.replace(targetPath);
        }
      });
    }
  }, [errorParam, targetPath]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setAuthStage("signing-in");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        toast.error(error.message);
        setAuthStage("idle");
        return;
      }

      // Immediately hand off with a hard navigation so the fresh session cookie is sent
      // directly with zero stale router-cache redirect loops
      setAuthStage("redirecting");
      window.location.replace(targetPath);
    } catch {
      toast.error("Unable to sign in. Please try again.");
      setAuthStage("idle");
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-12">
      {/* Left: Sign-in Panel */}
      <div className="relative flex flex-col justify-between px-6 py-10 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground text-background shadow-sm">
            <Nfc className="h-4.5 w-4.5" strokeWidth={2} />
          </div>
          <div>
            <div className="font-serif text-[17px] font-semibold leading-tight tracking-tight text-foreground">
              TapSync
            </div>
            <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
              NFC · QR Studio
            </div>
          </div>
        </div>

        <div className="mx-auto my-12 w-full max-w-[390px] animate-login-enter">
          <h1 className="font-serif text-[34px] font-medium leading-tight tracking-tight text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-muted">
            Sign in to manage smart tags, dynamic QR codes, customer orders, and 300 DPI print batches.
          </p>

          <form
            onSubmit={handleSubmit}
            autoComplete="off"
            className="mt-8 rounded-2xl border border-border bg-surface p-6 card-elevated space-y-4"
          >
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium text-foreground/85"
              >
                Admin email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="email"
                  name="tapsync-admin-email"
                  type="email"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@business.com"
                  className="flex h-11 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-sm text-foreground placeholder:text-muted/70 transition-colors duration-100 hover:border-border-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-foreground/85"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="password"
                  name="tapsync-admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="flex h-11 w-full rounded-lg border border-border bg-surface pr-11 pl-9 text-sm text-foreground placeholder:text-muted/70 transition-colors duration-100 hover:border-border-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground active:scale-95"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-10.5 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-transparent bg-accent px-5 text-sm font-medium text-accent-ink shadow-[0_2px_6px_rgba(74,107,93,0.18),inset_0_1px_0_rgba(255,252,245,0.18)] transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:pointer-events-none disabled:opacity-60 active:scale-[0.98] group"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {authStage === "redirecting" ? "Opening Studio…" : "Signing in…"}
                  </span>
                </>
              ) : (
                <>
                  <span>Sign in to Studio</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-4 text-center text-xs text-muted">
            Business owner with a smart card?{" "}
            <a
              href="/portal/login"
              className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
            >
              Client Portal Login →
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            Private admin studio
          </span>
          <span className="font-mono text-[11px]">Quiet · Fast · Ad-Free</span>
        </div>
      </div>

      {/* Right: Warm Linen & Sage Tactile Showcase (calm, alive, boutique craft) */}
      <div
        className="relative hidden overflow-hidden border-l border-border bg-surface-muted lg:col-span-6 lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12"
        style={{
          backgroundImage:
            "radial-gradient(circle at 86% 12%, rgba(74, 107, 93, 0.14), transparent 45%), radial-gradient(circle at 12% 88%, rgba(166, 120, 56, 0.15), transparent 46%)",
        }}
      >
        {/* Soft editorial grid lines */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />

        {/* Floating Ivory Stand Card */}
        <div className="relative z-10 w-full max-w-[390px] animate-login-enter">
          <div className="animate-float-calm relative rounded-[30px] border border-border-strong/70 bg-surface p-8 shadow-[0_28px_70px_-24px_rgba(42,37,32,0.22)]">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent-soft px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-accent">
                <span className="relative flex h-2 w-2 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-accent animate-live-breath" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                </span>
                Live Stand
              </div>
              <span className="font-mono text-[11px] text-muted">TS-0042</span>
            </div>

            <div className="my-8 flex flex-col items-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <span className="absolute inset-0 rounded-full border border-accent/30 animate-radar" />
                <span
                  className="absolute inset-0 rounded-full border border-[#a67838]/25 animate-radar"
                  style={{ animationDelay: "1.6s" }}
                />
                <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-border bg-surface shadow-[0_12px_28px_-10px_rgba(42,37,32,0.18)]">
                  <QrCode className="h-15 w-15 text-foreground" strokeWidth={1.55} />
                </div>
              </div>
              <div className="mt-6 text-center">
                <div className="font-serif text-[21px] font-medium tracking-tight text-foreground">
                  Tap or scan gently.
                </div>
                <div className="mt-1.5 text-xs leading-relaxed text-muted">
                  Update your destination anytime without ever reprinting a single stand.
                </div>
              </div>
            </div>

            {/* Calm Redirect Flow Pill */}
            <div className="space-y-2 rounded-2xl border border-border bg-surface-muted/70 p-3.5 font-mono text-[11px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium text-accent">
                  <Nfc className="h-3.5 w-3.5" /> /n/k7m2p
                </span>
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                  307
                </span>
              </div>
              <div className="flex items-center gap-2 text-muted">
                <ArrowRight className="h-3 w-3 opacity-60" />
                <span className="truncate">g.page/r/your-shop/review</span>
              </div>
            </div>
          </div>

          {/* Polite capability pills */}
          <div className="mt-5 grid grid-cols-3 gap-2.5 text-[11px] font-medium text-foreground/80">
            <div className="rounded-2xl border border-border bg-surface/85 px-3 py-2.5 text-center shadow-sm">
              <Zap className="mx-auto mb-1 h-3.5 w-3.5 text-accent" />
              Instant Link
            </div>
            <div className="rounded-2xl border border-border bg-surface/85 px-3 py-2.5 text-center shadow-sm">
              <RefreshCw className="mx-auto mb-1 h-3.5 w-3.5 text-[#4b6584]" />
              Live Updates
            </div>
            <div className="rounded-2xl border border-border bg-surface/85 px-3 py-2.5 text-center shadow-sm">
              <QrCode className="mx-auto mb-1 h-3.5 w-3.5 text-[#a67838]" />
              300 DPI Print
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginForm />
    </React.Suspense>
  );
}
