"use client";

import * as React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Moon,
  Nfc,
  QrCode,
  ShieldCheck,
  Star,
  Sun,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { portalLoginAction } from "@/lib/portal-actions";

export function PortalLoginClient() {
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [loginId, setLoginId] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPass, setShowPass] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tapsync-portal-mode-v2");
      if (saved === "dark" || saved === "light") {
        setMode(saved);
      }
    } catch {
      // Default stays crisp light mode
    }
  }, []);

  function toggleMode() {
    setMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("tapsync-portal-mode-v2", next);
      } catch {
        // Ignore
      }
      return next;
    });
  }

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

  const isDark = mode === "dark";
  const ui = isDark
    ? {
        bg: "#0b0f0e",
        panelBg: "#111615",
        card: "#141a18",
        input: "#0d1211",
        border: "#232c29",
        text: "#f3f6f5",
        muted: "#919e99",
      }
    : {
        bg: "#f5f7f6",
        panelBg: "#ebf0ed",
        card: "#ffffff",
        input: "#f7f9f8",
        border: "#e5ebe8",
        text: "#111827",
        muted: "#667085",
      };

  return (
    <div
      className="relative grid min-h-[100dvh] grid-cols-1 lg:grid-cols-12"
      style={{ backgroundColor: ui.bg, color: ui.text }}
    >
      {/* Top-Right Theme Switcher */}
      <div className="fixed top-5 right-5 z-30">
        <button
          type="button"
          onClick={toggleMode}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-xs transition active:scale-95"
          style={{
            backgroundColor: ui.card,
            borderColor: ui.border,
            color: ui.text,
          }}
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" /> Light
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#146c43]" /> Dark
            </>
          )}
        </button>
      </div>

      {/* Left Sign-In Form */}
      <div className="flex flex-col justify-between px-6 py-9 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="flex items-center gap-2.5">
          <div className="bento-hero flex h-10 w-10 items-center justify-center rounded-2xl text-white">
            <Nfc className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div>
            <div className="text-[17px] font-bold leading-tight tracking-tight">TapSync</div>
            <div className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: ui.muted }}>
              Client Workspace
            </div>
          </div>
        </div>

        <div className="mx-auto my-10 w-full max-w-[400px] animate-login-enter">
          <h1 className="text-[30px] font-bold leading-tight tracking-tight">
            Sign in to your portal
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed" style={{ color: ui.muted }}>
            Update your smart stand link, customize your Google Review page, and view customer ratings.
          </p>

          <form
            onSubmit={handleSubmit}
            autoComplete="off"
            className="mt-7 space-y-4 rounded-[24px] border p-6 shadow-xs"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <div>
              <label htmlFor="portal-id" className="mb-1.5 block text-xs font-semibold">
                Username / Stand ID / Email
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: ui.muted }}
                />
                <input
                  id="portal-id"
                  name="tapsync-portal-login-id"
                  required
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="e.g. ts-0002 or yourshop"
                  className="h-11 w-full rounded-xl border pr-3 pl-10 font-mono text-sm focus:border-[#146c43] focus:outline-none"
                  style={{
                    backgroundColor: ui.input,
                    borderColor: ui.border,
                    color: ui.text,
                  }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="portal-pass" className="mb-1.5 block text-xs font-semibold">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: ui.muted }}
                />
                <input
                  id="portal-pass"
                  name="tapsync-portal-password"
                  required
                  type={showPass ? "text" : "password"}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-xl border pr-11 pl-10 text-sm focus:border-[#146c43] focus:outline-none"
                  style={{
                    backgroundColor: ui.input,
                    borderColor: ui.border,
                    color: ui.text,
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg opacity-70 hover:opacity-100"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="bento-hero inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold text-white transition hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                </>
              ) : (
                <>
                  Open Dashboard <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-between text-xs" style={{ color: ui.muted }}>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#146c43]" />
            Protected owner portal
          </span>
          <span className="font-mono text-[11px]">TapSync · synchAD</span>
        </div>
      </div>

      {/* Right Donezo Bento Showcase */}
      <div
        className="hidden border-l lg:col-span-6 lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12"
        style={{ backgroundColor: ui.panelBg, borderColor: ui.border }}
      >
        <div className="w-full max-w-[430px] space-y-4">
          <div className="grid grid-cols-2 gap-3.5">
            <div className="bento-hero rounded-[24px] p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white/85">Active Stands</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#111827]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-4 text-3xl font-bold text-white">Live 24/7</div>
              <div className="mt-2 text-[11px] text-white/80">Instant redirect control</div>
            </div>

            <div
              className="rounded-[24px] border p-5"
              style={{ backgroundColor: ui.card, borderColor: ui.border }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Google Rating</span>
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full border"
                  style={{ borderColor: ui.border }}
                >
                  <Star className="h-4 w-4 text-amber-500" fill="currentColor" />
                </span>
              </div>
              <div className="mt-4 text-3xl font-bold">5.0 ★</div>
              <div className="mt-2 text-[11px]" style={{ color: ui.muted }}>
                Smart feedback workspace
              </div>
            </div>
          </div>

          <div
            className="rounded-[24px] border p-6 space-y-3"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e8f5ee] text-[#146c43]">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">Complete Self-Service Control</div>
                <div className="text-xs" style={{ color: ui.muted }}>
                  No reprints needed — changes apply in milliseconds
                </div>
              </div>
            </div>
            <div className="space-y-2 pt-1 text-xs" style={{ color: ui.muted }}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#146c43]" />
                Switch between Google Review Studio &amp; Direct Links
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#146c43]" />
                Dedicated Google Review settings &amp; live draft tester
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#146c43]" />
                Customer feedback inbox with 1-click WhatsApp reply
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
