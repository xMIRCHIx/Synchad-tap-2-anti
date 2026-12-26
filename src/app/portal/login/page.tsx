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
        backgroundColor: "#f5f0e6",
        backgroundImage:
          "radial-gradient(ellipse 75% 50% at 15% -10%, rgba(74, 107, 93, 0.14), transparent 62%), radial-gradient(ellipse 65% 48% at 90% 95%, rgba(166, 120, 56, 0.14), transparent 64%)",
      }}
    >
      <div className="w-full max-w-[395px] animate-login-enter">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="animate-float-calm flex h-13 w-13 items-center justify-center rounded-2xl border border-[#e3dacb] bg-[#fffdf8] text-[#4a6b5d] shadow-[0_12px_28px_-14px_rgba(42,37,32,0.22)]">
            <Nfc className="h-6 w-6" strokeWidth={1.85} />
          </div>
          <h1 className="mt-4 font-serif text-[30px] font-medium leading-tight tracking-tight text-[#2a2520]">
            Client Portal
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#6f665b]">
            Update your smart card link, tailor your review page, and view customer feedback.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[26px] border border-[#e3dacb] bg-[#fffdf8] p-6 shadow-[0_24px_60px_-28px_rgba(42,37,32,0.22)]"
        >
          <div>
            <label htmlFor="portal-id" className="mb-1.5 block text-xs font-medium text-[#3f3831]">
              Username / Card ID / Email
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#857b6f]" />
              <input
                id="portal-id"
                required
                autoComplete="username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. ts-0002, royal_chai, or name@synchad.com"
                className="h-11 w-full rounded-xl border border-[#dfd5c5] bg-[#faf6ef] pr-3 pl-9 font-mono text-sm text-[#2a2520] placeholder:text-[#9a8f82] transition-colors focus:border-[#4a6b5d] focus:bg-[#fffdf8] focus:outline-none focus:ring-2 focus:ring-[#4a6b5d]/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="portal-pass" className="mb-1.5 block text-xs font-medium text-[#3f3831]">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#857b6f]" />
              <input
                id="portal-pass"
                required
                type={showPass ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-[#dfd5c5] bg-[#faf6ef] pr-11 pl-9 text-sm text-[#2a2520] placeholder:text-[#9a8f82] transition-colors focus:border-[#4a6b5d] focus:bg-[#fffdf8] focus:outline-none focus:ring-2 focus:ring-[#4a6b5d]/15"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#6f665b] hover:bg-[#ede6d8] hover:text-[#2a2520]"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4a6b5d] text-sm font-medium text-[#faf8f4] shadow-[0_2px_8px_rgba(74,107,93,0.22)] transition hover:bg-[#3d5a4e] active:scale-[0.98] disabled:opacity-60"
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

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-[#7a7064]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#4a6b5d]" />
          Crafted by TapSync · synchAD
        </div>
      </div>
    </div>
  );
}
