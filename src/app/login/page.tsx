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
            <div className="text-sm font-semibold tracking-tight text-foreground">
              TapSync
            </div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
              NFC · QR Studio
            </div>
          </div>
        </div>

        <div className="mx-auto my-12 w-full max-w-[390px] animate-login-enter">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-muted">
            Sign in to manage smart tags, dynamic QR codes, customer orders, and 300 DPI print batches.
          </p>

          <form
            onSubmit={handleSubmit}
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
                  name="email"
                  type="email"
                  autoComplete="username"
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
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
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
              className="mt-2 inline-flex h-10.5 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-transparent bg-accent px-5 text-sm font-medium text-accent-ink shadow-[0_1px_2px_rgba(15,118,110,0.28),inset_0_1px_0_rgba(255,255,255,0.18)] transition-colors duration-100 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:pointer-events-none disabled:opacity-60 active:scale-[0.98] group"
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Row-level secured admin workspace
          </span>
          <span className="font-mono text-[11px]">HTTP 307 · Zero Ads</span>
        </div>
      </div>

      {/* Right: Architectural Hardware Showcase (pure CSS gradients, zero blur GPU lag) */}
      <div
        className="relative hidden overflow-hidden bg-[#090c10] lg:col-span-6 lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12"
        style={{
          backgroundImage:
            "radial-gradient(circle at 92% 8%, rgba(20, 184, 166, 0.22), transparent 42%), radial-gradient(circle at 8% 92%, rgba(59, 130, 246, 0.18), transparent 42%)",
        }}
      >
        {/* Subtle technical grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        {/* Virtual NFC + QR Acrylic Stand */}
        <div className="relative z-10 w-full max-w-[390px] animate-login-enter">
          <div className="relative rounded-[28px] border border-white/12 bg-[#11161d]/95 p-8 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live Smart Tag
              </div>
              <span className="font-mono text-[11px] text-slate-400">TS-0042</span>
            </div>

            <div className="my-8 flex flex-col items-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <span className="absolute inset-0 rounded-full border border-teal-400/35 animate-radar" />
                <span
                  className="absolute inset-0 rounded-full border border-blue-400/25 animate-radar"
                  style={{ animationDelay: "1.3s" }}
                />
                <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-white/15 bg-white shadow-2xl">
                  <QrCode className="h-16 w-16 text-slate-900" strokeWidth={1.6} />
                </div>
              </div>
              <div className="mt-5 text-center">
                <div className="text-base font-semibold tracking-tight text-white">
                  Tap or Scan Once.
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Swap destinations forever without reprinting a single stand.
                </div>
              </div>
            </div>

            {/* Live Redirect Pipeline */}
            <div className="space-y-2 rounded-2xl border border-white/10 bg-black/40 p-3.5 font-mono text-[11px]">
              <div className="flex items-center justify-between text-slate-400">
                <span className="flex items-center gap-1.5 text-teal-300">
                  <Nfc className="h-3.5 w-3.5" /> /n/k7m2p
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  307
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <ArrowRight className="h-3 w-3 text-slate-500" />
                <span className="truncate">g.page/r/cafe-mocha/review</span>
              </div>
            </div>
          </div>

          {/* Floating capability pills */}
          <div className="mt-5 grid grid-cols-3 gap-2.5 text-[11px] text-slate-300">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-center">
              <Zap className="mx-auto mb-1 h-3.5 w-3.5 text-teal-400" />
              Instant Redirect
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-center">
              <RefreshCw className="mx-auto mb-1 h-3.5 w-3.5 text-blue-400" />
              Bulk 500x Gen
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-center">
              <QrCode className="mx-auto mb-1 h-3.5 w-3.5 text-amber-400" />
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
