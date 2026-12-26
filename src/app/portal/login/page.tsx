"use client";

import * as React from "react";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Nfc, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { portalLoginAction } from "@/lib/portal-actions";

export default function PortalLoginPage() {
  const [loginId, setLoginId] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPass, setShowPass] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await portalLoginAction(loginId, password);
      if (res.error) {
        toast.error(res.error);
        setLoading(false);
        return;
      }
      window.location.replace("/portal");
    } catch {
      toast.error("Unable to sign in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-4 py-10"
      style={{
        backgroundColor: "#090c11",
        backgroundImage:
          "radial-gradient(ellipse 75% 50% at 50% -10%, rgba(20, 184, 166, 0.22), transparent 62%), radial-gradient(ellipse 60% 45% at 85% 95%, rgba(212, 175, 55, 0.14), transparent 65%)",
      }}
    >
      <div className="w-full max-w-[390px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-teal-300 shadow-lg">
            <Nfc className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
            Client Portal
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Manage your smart card link, review helper, and customer feedback.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-white/12 bg-white/[0.045] p-6 shadow-2xl backdrop-blur-xl"
        >
          <div>
            <label htmlFor="portal-id" className="mb-1.5 block text-xs font-medium text-slate-300">
              Username / Card ID / Email
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="portal-id"
                required
                autoComplete="username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. ts-0002, royal_chai, or name@synchad.com"
                className="h-11 w-full rounded-xl border border-white/15 bg-black/30 pr-3 pl-9 font-mono text-sm text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="portal-pass" className="mb-1.5 block text-xs font-medium text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="portal-pass"
                required
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-white/15 bg-black/30 pr-11 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-500 text-sm font-semibold text-slate-950 shadow-lg transition hover:bg-teal-400 active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
              </>
            ) : (
              <>
                Open My Portal <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Secured by TapSync · synchAD
        </div>
      </div>
    </div>
  );
}
