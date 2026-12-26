"use client";

import * as React from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Moon,
  Nfc,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { portalLoginAction } from "@/lib/portal-actions";

export default function PortalLoginPage() {
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [loginId, setLoginId] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPass, setShowPass] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tapsync-portal-theme");
      if (saved === "dark" || saved === "light") {
        setMode(saved);
      } else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
        setMode("dark");
      }
    } catch {
      // Ignore
    }
  }, []);

  function toggleMode() {
    setMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("tapsync-portal-theme", next);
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

  return (
    <div
      className="relative grid min-h-[100dvh] grid-cols-1 overflow-hidden lg:grid-cols-12"
      style={{
        backgroundColor: isDark ? "#0c0e12" : "#f5efe4",
        color: isDark ? "#f5f1ea" : "#1c1815",
      }}
    >
      {/* Floating Theme Toggle */}
      <div className="fixed top-4 right-4 z-30">
        <button
          type="button"
          onClick={toggleMode}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold shadow-sm backdrop-blur-md transition active:scale-95"
          style={{
            backgroundColor: isDark ? "rgba(22,25,32,0.88)" : "rgba(255,253,249,0.92)",
            borderColor: isDark ? "#2a303c" : "#dfd5c5",
            color: isDark ? "#f5f1ea" : "#1c1815",
          }}
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-[#e2b86b]" /> Light
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#2c5e4f]" /> Dark
            </>
          )}
        </button>
      </div>

      {/* Left Sign-In Column */}
      <div className="relative z-10 flex flex-col justify-between px-6 py-9 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl border shadow-xs"
            style={{
              backgroundColor: isDark ? "#171b22" : "#fffdfa",
              borderColor: isDark ? "#2b313d" : "#dfd5c5",
              color: isDark ? "#6ec4a7" : "#2c5e4f",
            }}
          >
            <Nfc className="h-5 w-5" strokeWidth={1.9} />
          </div>
          <div>
            <div className="font-serif text-[17px] font-semibold leading-tight tracking-tight">
              TapSync
            </div>
            <div
              className="text-[10px] font-semibold uppercase tracking-[0.16em]"
              style={{ color: isDark ? "#9c958b" : "#73695d" }}
            >
              Business Owner Portal
            </div>
          </div>
        </div>

        <div className="mx-auto my-10 w-full max-w-[400px] animate-login-enter">
          <div
            className="mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em]"
            style={{
              backgroundColor: isDark ? "rgba(110,196,167,0.12)" : "#e6f0ec",
              borderColor: isDark ? "rgba(110,196,167,0.25)" : "rgba(44,94,79,0.2)",
              color: isDark ? "#6ec4a7" : "#2c5e4f",
            }}
          >
            <Sparkles className="h-3 w-3" /> Self-Service Control Center
          </div>

          <h1 className="font-serif text-[34px] font-medium leading-tight tracking-tight">
            Manage your smart stands.
          </h1>
          <p
            className="mt-2 text-sm leading-relaxed"
            style={{ color: isDark ? "#9d968c" : "#6c6256" }}
          >
            Switch destinations anytime, customize your Google Review assistant, and respond to private customer feedback.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-7 space-y-4 rounded-[26px] border p-6"
            style={{
              backgroundColor: isDark ? "#14181f" : "#fffdfa",
              borderColor: isDark ? "#262c37" : "#e3dacb",
              boxShadow: isDark
                ? "0 24px 60px -24px rgba(0,0,0,0.75)"
                : "0 24px 55px -26px rgba(42,35,24,0.18)",
            }}
          >
            <div>
              <label
                htmlFor="portal-id"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: isDark ? "#d6cfc5" : "#3f3831" }}
              >
                Username / Card ID / Email
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: isDark ? "#837d74" : "#857b6f" }}
                />
                <input
                  id="portal-id"
                  required
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="e.g. ts-0002, royal_chai, or shop@email.com"
                  className="h-11 w-full rounded-xl border pr-3 pl-10 font-mono text-sm transition-colors focus:outline-none"
                  style={{
                    backgroundColor: isDark ? "#0f1217" : "#faf6ee",
                    borderColor: isDark ? "#2a303c" : "#dfd5c5",
                    color: isDark ? "#f5f1ea" : "#1c1815",
                  }}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="portal-pass"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: isDark ? "#d6cfc5" : "#3f3831" }}
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: isDark ? "#837d74" : "#857b6f" }}
                />
                <input
                  id="portal-pass"
                  required
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-xl border pr-11 pl-10 text-sm transition-colors focus:outline-none"
                  style={{
                    backgroundColor: isDark ? "#0f1217" : "#faf6ee",
                    borderColor: isDark ? "#2a303c" : "#dfd5c5",
                    color: isDark ? "#f5f1ea" : "#1c1815",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg opacity-75 hover:opacity-100"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold shadow-md transition hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
              style={{
                backgroundColor: isDark ? "#6ec4a7" : "#2c5e4f",
                color: isDark ? "#071812" : "#fdfbf7",
              }}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Opening Dashboard…
                </>
              ) : (
                <>
                  Sign in to My Portal <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ color: isDark ? "#837d74" : "#7a7064" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" style={{ color: isDark ? "#6ec4a7" : "#2c5e4f" }} />
            Encrypted card owner workspace
          </span>
          <span className="font-mono text-[11px]">TapSync · synchAD</span>
        </div>
      </div>

      {/* Right Luxury Visual Stage (Desktop) */}
      <div
        className="relative hidden overflow-hidden border-l lg:col-span-6 lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-12"
        style={{
          backgroundColor: isDark ? "#101319" : "#ede5d6",
          borderColor: isDark ? "#232833" : "#dfd5c5",
        }}
      >
        <div
          aria-hidden="true"
          className="animate-aurora-a pointer-events-none absolute -top-20 -right-16 h-80 w-80 rounded-full"
          style={{
            background: isDark
              ? "radial-gradient(circle, rgba(110,196,167,0.18) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(44,94,79,0.16) 0%, transparent 70%)",
          }}
        />
        <div
          aria-hidden="true"
          className="animate-aurora-b pointer-events-none absolute -bottom-24 -left-16 h-96 w-96 rounded-full"
          style={{
            background: isDark
              ? "radial-gradient(circle, rgba(226,184,107,0.16) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(184,132,47,0.18) 0%, transparent 70%)",
          }}
        />

        <div className="relative z-10 w-full max-w-[400px] space-y-4">
          {/* Card 1: Stand Control Preview */}
          <div
            className="animate-float-calm rounded-[28px] border p-6 shadow-2xl"
            style={{
              backgroundColor: isDark ? "#161a22" : "#fffdfa",
              borderColor: isDark ? "#2b3240" : "#e0d6c5",
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]"
                style={{
                  backgroundColor: isDark ? "rgba(110,196,167,0.14)" : "#e6f0ec",
                  color: isDark ? "#6ec4a7" : "#2c5e4f",
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" /> Live NFC + QR Stand
              </span>
              <span className="font-mono text-xs opacity-60">LOCKED CHIP</span>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border"
                style={{
                  backgroundColor: isDark ? "#0e1116" : "#faf6ee",
                  borderColor: isDark ? "#262c37" : "#e2d8c7",
                }}
              >
                <QrCode className="h-9 w-9" strokeWidth={1.6} />
              </div>
              <div>
                <div className="font-serif text-lg font-medium">Full Owner Control</div>
                <p className="mt-0.5 text-xs leading-relaxed opacity-75">
                  Switch between Google Reviews, Instagram, WhatsApp, or Website in one click.
                </p>
              </div>
            </div>
          </div>

          {/* Card 2: Smart Review Preview */}
          <div
            className="rounded-[26px] border p-5 shadow-xl"
            style={{
              backgroundColor: isDark ? "#161a22" : "#fffdfa",
              borderColor: isDark ? "#2b3240" : "#e0d6c5",
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Dedicated Google Review Studio</span>
              <div className="flex items-center gap-0.5 text-[#d89e38]">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="h-3.5 w-3.5" fill="currentColor" />
                ))}
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed opacity-75">
              1–3★ ratings stay private in your inbox so you can resolve issues directly, while 4–5★ customers get unique ready-to-post Google drafts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
