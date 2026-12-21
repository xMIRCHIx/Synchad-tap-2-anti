"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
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
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button, Input, Label } from "@/components/ui/primitives";
import { toast } from "sonner";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const errorParam = searchParams.get("error");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const targetPath = React.useMemo(
    () => (nextPath.startsWith("/") ? nextPath : "/"),
    [nextPath]
  );

  React.useEffect(() => {
    if (errorParam === "unauthorized") {
      toast.error("Your account is not in the admin allowlist yet.");
      return;
    }
    // Prefetch dashboard route for instant post-login transition
    router.prefetch(targetPath);

    // If this device already has a valid session, skip login immediately
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        router.replace(targetPath);
      }
    });
  }, [errorParam, router, targetPath]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        toast.error(error.message);
        setLoading(false);
        return;
      }

      toast.success("Welcome back");
      router.replace(targetPath);
    } catch {
      toast.error("Unable to sign in. Please try again.");
      setLoading(false);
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

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto my-12 w-full max-w-[390px]"
        >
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
              <Label htmlFor="email">Admin email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@business.com"
                  className="pl-9 h-11"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-9 pr-11 h-11"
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

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="mt-2 w-full group"
            >
              Sign in to Studio
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Button>
          </form>
        </motion.div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Row-level secured admin workspace
          </span>
          <span className="font-mono text-[11px]">HTTP 307 · Zero Ads</span>
        </div>
      </div>

      {/* Right: Architectural Hardware Showcase */}
      <div className="relative hidden overflow-hidden bg-[#090c10] lg:col-span-6 lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12">
        {/* Subtle technical grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        {/* Crisp radial teal wash */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-[440px] w-[440px] rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #14b8a6 0%, transparent 70%)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-[380px] w-[380px] rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, #3b82f6 0%, transparent 70%)" }}
        />

        {/* Interactive virtual NFC + QR Acrylic Stand */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-[390px]"
        >
          <div className="relative rounded-[28px] border border-white/12 bg-gradient-to-b from-white/[0.08] to-white/[0.02] p-8 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            {/* Radar pulse rings */}
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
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
        </motion.div>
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
