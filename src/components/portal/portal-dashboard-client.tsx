"use client";

import * as React from "react";
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Link2,
  Lock,
  LogOut,
  MessageSquareWarning,
  Nfc,
  Phone,
  QrCode,
  Save,
  Sparkles,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import {
  analyzeWebsiteForReviewAction,
  portalLogoutAction,
  portalSaveReviewProfileAction,
  portalToggleReviewStatusAction,
  portalUpdateProductLinkAction,
} from "@/lib/portal-actions";
import { BUSINESS_CATEGORIES, type ReviewLanguage } from "@/lib/review-generator";

interface PortalProduct {
  id: string;
  product_code: string;
  name: string;
  product_type: string;
  status: string;
  destination_url: string | null;
  qr_short_code: string;
  nfc_short_code: string;
  qr_scan_count: number;
  nfc_tap_count: number;
}

interface PortalReviewProfile {
  product_id: string;
  enabled: boolean;
  business_name: string;
  category: string;
  highlights: string[];
  language: ReviewLanguage;
  google_review_url: string | null;
  website_url?: string | null;
  about_business?: string | null;
  has_gemini_key?: boolean;
  gemini_key_hint?: string | null;
}

interface PortalReviewItem {
  id: string;
  product_id: string;
  rating: number;
  tags: string[];
  review_text: string | null;
  reviewer_name: string | null;
  reviewer_phone: string | null;
  routed_to: "internal" | "google";
  status: "new" | "resolved";
  created_at: string;
}

export function PortalDashboardClient({
  account,
  products: initialProducts,
  profiles,
  initialReviews,
  baseUrl,
}: {
  account: { loginId: string; displayName: string; accountType: "card" | "customer" };
  products: PortalProduct[];
  profiles: PortalReviewProfile[];
  initialReviews: PortalReviewItem[];
  baseUrl: string;
}) {
  const [tab, setTab] = React.useState<"cards" | "reviews">("cards");
  const [products, setProducts] = React.useState<PortalProduct[]>(initialProducts);
  const [reviews, setReviews] = React.useState<PortalReviewItem[]>(initialReviews);
  const [ratingFilter, setRatingFilter] = React.useState<"all" | "low" | "high">("all");

  // Local editable links map
  const [linkDrafts, setLinkDrafts] = React.useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initialProducts) map[p.id] = p.destination_url || "";
    return map;
  });
  const [savingLinkId, setSavingLinkId] = React.useState<string | null>(null);

  // Review helper profile drafts
  const [profileOpenId, setProfileOpenId] = React.useState<string | null>(null);
  const [profileDrafts, setProfileDrafts] = React.useState<Record<string, PortalReviewProfile>>(() => {
    const map: Record<string, PortalReviewProfile> = {};
    for (const p of initialProducts) {
      const existing = profiles.find((pr) => pr.product_id === p.id);
      map[p.id] = existing ?? {
        product_id: p.id,
        enabled: true,
        business_name: p.name,
        category: "general",
        highlights: ["great service", "friendly staff", "clean place", "value for money"],
        language: "english",
        google_review_url: p.destination_url && !p.destination_url.includes("/r/") ? p.destination_url : "",
      };
    }
    return map;
  });
  const [savingProfileId, setSavingProfileId] = React.useState<string | null>(null);
  const [autofillId, setAutofillId] = React.useState<string | null>(null);
  const [geminiDrafts, setGeminiDrafts] = React.useState<Record<string, string>>({});

  const totalScans = products.reduce((s, p) => s + Number(p.qr_scan_count || 0), 0);
  const totalTaps = products.reduce((s, p) => s + Number(p.nfc_tap_count || 0), 0);
  const lowReviews = reviews.filter((r) => r.rating <= 3);
  const highReviews = reviews.filter((r) => r.rating >= 4);
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : "—";

  const filteredReviews = reviews.filter((r) => {
    if (ratingFilter === "low") return r.rating <= 3;
    if (ratingFilter === "high") return r.rating >= 4;
    return true;
  });

  async function handleSaveLink(product: PortalProduct, overrideUrl?: string) {
    setSavingLinkId(product.id);
    try {
      const target = overrideUrl ?? linkDrafts[product.id] ?? "";
      const res = await portalUpdateProductLinkAction(product.id, target);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, destination_url: res.destinationUrl ?? null } : p))
      );
      setLinkDrafts((prev) => ({ ...prev, [product.id]: res.destinationUrl ?? "" }));
      toast.success(`${product.product_code} link updated live!`);
    } finally {
      setSavingLinkId(null);
    }
  }

  async function handleSaveProfile(product: PortalProduct, alsoActivateHelper: boolean, clearKey = false) {
    const draft = profileDrafts[product.id];
    if (!draft) return;
    setSavingProfileId(product.id);
    try {
      const res = await portalSaveReviewProfileAction(product.id, {
        enabled: draft.enabled,
        business_name: draft.business_name,
        category: draft.category,
        highlights: draft.highlights.map((s) => s.trim()).filter(Boolean),
        language: draft.language,
        google_review_url: draft.google_review_url || "",
        website_url: draft.website_url || "",
        about_business: draft.about_business || "",
        gemini_api_key: geminiDrafts[product.id] || undefined,
        clear_gemini_key: clearKey,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setProfileDrafts((prev) => ({
        ...prev,
        [product.id]: {
          ...draft,
          has_gemini_key: res.has_gemini_key,
          gemini_key_hint: res.gemini_key_hint,
        },
      }));
      setGeminiDrafts((prev) => ({ ...prev, [product.id]: "" }));
      if (alsoActivateHelper) {
        const helperUrl = `${baseUrl.replace(/\/+$/, "")}/r/${product.qr_short_code}`;
        await handleSaveLink(product, helperUrl);
      } else {
        toast.success(clearKey ? "Gemini key removed." : "Review Helper profile saved!");
      }
      if (!clearKey) setProfileOpenId(null);
    } finally {
      setSavingProfileId(null);
    }
  }

  async function handleToggleResolved(rev: PortalReviewItem) {
    const next = rev.status === "resolved" ? "new" : "resolved";
    const res = await portalToggleReviewStatusAction(rev.id, next);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setReviews((prev) => prev.map((r) => (r.id === rev.id ? { ...r, status: next } : r)));
  }

  async function handleLogout() {
    await portalLogoutAction();
    window.location.replace("/portal/login");
  }

  return (
    <div className="min-h-[100dvh] bg-[#0a0d12] text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0a0d12]/90 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300 border border-teal-400/25">
              <Nfc className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">{account.displayName}</div>
              <div className="font-mono text-[10px] text-slate-400">
                ID: {account.loginId} · {account.accountType === "card" ? "Card Portal" : "Business Portal"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="text-[11px] text-slate-400">QR Scans</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-teal-300">{totalScans}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="text-[11px] text-slate-400">NFC Taps</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-blue-300">{totalTaps}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="text-[11px] text-slate-400">Needs Attention (1–3★)</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-amber-300">
              {lowReviews.length}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="text-[11px] text-slate-400">Avg Rating</div>
            <div className="mt-1 flex items-center gap-1.5 text-2xl font-bold tabular-nums text-white">
              {avgRating} <Star className="h-4.5 w-4.5 text-amber-400" fill="currentColor" />
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("cards")}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition ${
              tab === "cards"
                ? "border-teal-400/50 bg-teal-500/15 text-teal-200"
                : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" /> My Cards &amp; Links ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("reviews")}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition ${
              tab === "reviews"
                ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
            }`}
          >
            <MessageSquareWarning className="h-3.5 w-3.5" /> Reviews &amp; Feedback ({reviews.length})
          </button>
        </div>

        {/* TAB 1: CARDS & LINKS */}
        {tab === "cards" && (
          <div className="space-y-4">
            {products.map((p) => {
              const helperUrl = `${baseUrl.replace(/\/+$/, "")}/r/${p.qr_short_code}`;
              const usingHelper = (p.destination_url || "").includes(`/r/${p.qr_short_code}`);
              const draft = profileDrafts[p.id];
              const isOpen = profileOpenId === p.id;

              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                          {p.product_code}
                        </span>
                        <h2 className="text-base font-semibold text-white">{p.name}</h2>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <QrCode className="h-3 w-3 text-teal-400" /> {p.qr_scan_count} scans
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Nfc className="h-3 w-3 text-blue-400" /> {p.nfc_tap_count} taps
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                          <Lock className="h-3 w-3" /> NFC ID locked ({p.nfc_short_code})
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={helperUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/20"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> Preview Review Page
                      </a>
                    </div>
                  </div>

                  {/* Destination URL editor */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">
                      Live Destination Link (changes apply immediately — no reprint!)
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        value={linkDrafts[p.id] ?? ""}
                        onChange={(e) =>
                          setLinkDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder="https://g.page/r/.../review or Instagram / WhatsApp / Menu link"
                        className="h-10 flex-1 rounded-xl border border-white/15 bg-black/35 px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingLinkId === p.id}
                        onClick={() => handleSaveLink(p)}
                        className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-teal-400 disabled:opacity-60"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingLinkId === p.id ? "Saving…" : "Update Link"}
                      </button>
                    </div>
                  </div>

                  {/* Smart Review Helper Toggle & Settings */}
                  <div className="rounded-xl border border-white/10 bg-black/25 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                          Smart Review Helper (1–3★ Private · 4–5★ AI Review + Google)
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {usingHelper
                            ? "Active on this card — taps & scans open your Smart Review page."
                            : "Customize business highlights & activate with 1 click."}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setProfileOpenId(isOpen ? null : p.id)}
                        className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                      >
                        {isOpen ? "Close" : "Configure"}
                      </button>
                    </div>

                    {isOpen && draft && (
                      <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
                        <div className="rounded-lg border border-teal-400/20 bg-teal-500/[0.06] p-3 space-y-2">
                          <label className="flex items-center gap-1.5 text-[11px] font-medium text-teal-200">
                            <Globe className="h-3.5 w-3.5" />
                            Business Website URL (Optional · Auto-Fill Profile)
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              value={draft.website_url || ""}
                              onChange={(e) =>
                                setProfileDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, website_url: e.target.value },
                                }))
                              }
                              placeholder="https://yourshop.com"
                              className="h-9 flex-1 rounded-lg border border-white/15 bg-black/35 px-3 font-mono text-[11px] text-white"
                            />
                            <button
                              type="button"
                              disabled={autofillId === p.id || !(draft.website_url || "").trim()}
                              onClick={async () => {
                                setAutofillId(p.id);
                                try {
                                  const res = await analyzeWebsiteForReviewAction({
                                    url: draft.website_url || "",
                                    productId: p.id,
                                    draftGeminiKey: geminiDrafts[p.id] || undefined,
                                    asAdmin: false,
                                  });
                                  if (res.error || !res.result) {
                                    toast.error(res.error || "Could not read website.");
                                    return;
                                  }
                                  setProfileDrafts((prev) => ({
                                    ...prev,
                                    [p.id]: {
                                      ...draft,
                                      website_url: res.result!.website_url,
                                      business_name: res.result!.business_name || draft.business_name,
                                      category: res.result!.category,
                                      highlights: res.result!.highlights,
                                      about_business: res.result!.about_business || draft.about_business,
                                    },
                                  }));
                                  toast.success(
                                    res.result.source === "gemini"
                                      ? "Auto-filled using AI from your website!"
                                      : "Auto-filled from your website metadata!"
                                  );
                                } finally {
                                  setAutofillId(null);
                                }
                              }}
                              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-teal-400/35 bg-teal-500/20 px-3 text-[11px] font-semibold text-teal-200 hover:bg-teal-500/30 disabled:opacity-50"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              {autofillId === p.id ? "Reading…" : "Auto-Fill"}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] text-slate-400">Business Name</label>
                            <input
                              value={draft.business_name}
                              onChange={(e) =>
                                setProfileDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, business_name: e.target.value },
                                }))
                              }
                              className="h-9 w-full rounded-lg border border-white/15 bg-black/35 px-3 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] text-slate-400">Business Category</label>
                            <select
                              value={draft.category}
                              onChange={(e) => {
                                const cat = BUSINESS_CATEGORIES.find((c) => c.id === e.target.value);
                                setProfileDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: {
                                    ...draft,
                                    category: e.target.value,
                                    highlights: cat ? cat.defaultHighlights : draft.highlights,
                                  },
                                }));
                              }}
                              className="h-9 w-full rounded-lg border border-white/15 bg-[#0f131b] px-3 text-xs text-white"
                            >
                              {BUSINESS_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] text-slate-400">
                              Google Review Link (for 4–5★ button)
                            </label>
                            <input
                              value={draft.google_review_url || ""}
                              onChange={(e) =>
                                setProfileDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, google_review_url: e.target.value },
                                }))
                              }
                              placeholder="https://g.page/r/.../review"
                              className="h-9 w-full rounded-lg border border-white/15 bg-black/35 px-3 font-mono text-[11px] text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] text-slate-400">Default Review Language</label>
                            <select
                              value={draft.language}
                              onChange={(e) =>
                                setProfileDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, language: e.target.value as ReviewLanguage },
                                }))
                              }
                              className="h-9 w-full rounded-lg border border-white/15 bg-[#0f131b] px-3 text-xs text-white"
                            >
                              <option value="english">English</option>
                              <option value="hinglish">Hinglish</option>
                              <option value="hindi">Hindi</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">
                            Business Highlights (comma-separated — used to generate unique reviews!)
                          </label>
                          <input
                            value={draft.highlights.join(", ")}
                            onChange={(e) =>
                              setProfileDrafts((prev) => ({
                                ...prev,
                                [p.id]: {
                                  ...draft,
                                  highlights: e.target.value.split(",").map((s) => s.replace(/^\s+/, "")),
                                },
                              }))
                            }
                            placeholder="delicious coffee, fast service, polite staff, clean ambience"
                            className="h-9 w-full rounded-lg border border-white/15 bg-black/35 px-3 text-xs text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">
                            About Your Business (1–2 lines — helps AI write super genuine reviews!)
                          </label>
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={draft.about_business || ""}
                            onChange={(e) =>
                              setProfileDrafts((prev) => ({
                                ...prev,
                                [p.id]: { ...draft, about_business: e.target.value },
                              }))
                            }
                            placeholder="e.g. Wedding & portrait photo studio known for natural lighting, creative edits & fast delivery."
                            className="w-full rounded-lg border border-white/15 bg-black/35 p-2.5 text-xs text-white placeholder:text-slate-500"
                          />
                        </div>

                        <div className="rounded-lg border border-white/10 bg-black/25 p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-[11px] font-medium text-teal-200">
                              Own Gemini API Key (Optional — Free at aistudio.google.com)
                            </label>
                            {draft.has_gemini_key && (
                              <span className="inline-flex items-center gap-2 text-[10px] font-mono text-emerald-300">
                                Saved {draft.gemini_key_hint || "key"}
                                <button
                                  type="button"
                                  onClick={() => handleSaveProfile(p, false, true)}
                                  className="cursor-pointer text-rose-300 underline"
                                >
                                  Remove
                                </button>
                              </span>
                            )}
                          </div>
                          <input
                            type="password"
                            value={geminiDrafts[p.id] || ""}
                            onChange={(e) =>
                              setGeminiDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                            }
                            placeholder={
                              draft.has_gemini_key
                                ? "Paste a new key to replace existing key…"
                                : "AIzaSy… (leave blank to use built-in free generator)"
                            }
                            className="h-9 w-full rounded-lg border border-white/15 bg-black/40 px-3 font-mono text-[11px] text-white placeholder:text-slate-500"
                          />
                          <p className="text-[10px] text-slate-500">
                            Stored securely server-side only (never exposed to customers). Used only for your business&apos;s reviews.
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={savingProfileId === p.id}
                            onClick={() => handleSaveProfile(p, false)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10"
                          >
                            Save Settings Only
                          </button>
                          <button
                            type="button"
                            disabled={savingProfileId === p.id}
                            onClick={() => handleSaveProfile(p, true)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                          >
                            <Sparkles className="h-3.5 w-3.5" /> Save &amp; Activate on Card
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: REVIEWS & FEEDBACK INBOX */}
        {tab === "reviews" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "all", label: `All (${reviews.length})` },
                { id: "low", label: `1–3★ Private (${lowReviews.length})` },
                { id: "high", label: `4–5★ Happy (${highReviews.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRatingFilter(f.id as "all" | "low" | "high")}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
                    ratingFilter === f.id
                      ? "border-white bg-white text-slate-950"
                      : "border-white/15 bg-white/5 text-slate-300"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredReviews.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 py-14 text-center text-xs text-slate-400">
                No customer feedback yet. Activate the Smart Review Helper on your card to start collecting ratings!
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredReviews.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-2xl border p-4 space-y-2 ${
                      r.rating <= 3
                        ? "border-amber-400/30 bg-amber-500/[0.06]"
                        : "border-white/10 bg-white/[0.035]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className="h-3.5 w-3.5"
                              fill={n <= r.rating ? "currentColor" : "transparent"}
                              strokeWidth={1.6}
                            />
                          ))}
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            r.routed_to === "google"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {r.routed_to === "google" ? "Dashboard + Google" : "Private Feedback"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleResolved(r)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-semibold ${
                          r.status === "resolved"
                            ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                            : "border-white/15 bg-white/5 text-slate-300"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {r.status === "resolved" ? "Resolved" : "Mark Resolved"}
                      </button>
                    </div>

                    {r.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {r.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-slate-200"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}

                    {r.review_text && (
                      <p className="text-xs leading-relaxed text-slate-200">{r.review_text}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      {r.reviewer_name && <span>{r.reviewer_name}</span>}
                      {r.reviewer_phone && (
                        <a
                          href={`tel:${r.reviewer_phone}`}
                          className="inline-flex items-center gap-1 text-teal-300 hover:underline"
                        >
                          <Phone className="h-3 w-3" /> {r.reviewer_phone}
                        </a>
                      )}
                      <span>
                        {new Date(r.created_at).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                      <a
                        href={`/r/${products.find((p) => p.id === r.product_id)?.qr_short_code || ""}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                      >
                        <ExternalLink className="h-3 w-3" />{" "}
                        {products.find((p) => p.id === r.product_id)?.product_code}
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
