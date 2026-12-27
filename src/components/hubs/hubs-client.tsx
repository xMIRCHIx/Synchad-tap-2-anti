"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  ImagePlus,
  LayoutGrid,
  Link2,
  List,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Label, Select, Switch } from "@/components/ui/primitives";
import { HubView } from "@/components/hubs/hub-view";
import { HubLinkGlyph } from "@/components/hubs/hub-icon";
import {
  HUB_LINK_TYPES,
  HUB_THEMES,
  buildHubPublicUrl,
  getHubLinkMeta,
  sanitizeHubSlug,
  type HubLayoutStyle,
  type HubLinkItem,
  type HubLinkType,
  type HubThemeId,
  type SmartHub,
} from "@/lib/smart-hubs";
import {
  attachHubToProductAction,
  deleteSmartHubAction,
  saveSmartHubAction,
  toggleSmartHubActiveAction,
} from "@/lib/hub-actions";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";
import { buildQrStylingOptions } from "@/lib/qr-export";
import { cn } from "@/lib/utils";

interface MiniProduct {
  id: string;
  product_code: string;
  name: string;
  qr_short_code: string;
  nfc_short_code: string;
  destination_url: string | null;
}

function makeDefaultLinks(): HubLinkItem[] {
  return [
    {
      id: `lnk-g-${Date.now()}`,
      type: "google_review",
      label: "Rate us on Google",
      subtitle: "Takes 10 seconds · Thank you!",
      url: "",
      highlight: true,
    },
    {
      id: `lnk-ig-${Date.now() + 1}`,
      type: "instagram",
      label: "Follow on Instagram",
      subtitle: "Reels, offers & updates",
      url: "",
    },
    {
      id: `lnk-wa-${Date.now() + 2}`,
      type: "whatsapp",
      label: "Chat on WhatsApp",
      subtitle: "Quick replies & orders",
      url: "",
    },
    {
      id: `lnk-upi-${Date.now() + 3}`,
      type: "upi",
      label: "Pay with UPI",
      subtitle: "GPay · PhonePe · Paytm",
      url: "",
    },
  ];
}

export function HubsClient({
  initialHubs,
  products,
  googleUrlByProduct = {},
  baseUrl,
  tableMissing,
}: {
  initialHubs: SmartHub[];
  products: MiniProduct[];
  googleUrlByProduct?: Record<string, string>;
  baseUrl: string;
  tableMissing: boolean;
}) {
  const searchParams = useSearchParams();
  const [hubs, setHubs] = React.useState<SmartHub[]>(initialHubs);
  const [editingId, setEditingId] = React.useState<string | null>(initialHubs[0]?.id ?? null);
  const [isCreating, setIsCreating] = React.useState(initialHubs.length === 0);
  const [productList, setProductList] = React.useState<MiniProduct[]>(products);
  const [googleMap, setGoogleMap] = React.useState<Record<string, string>>(googleUrlByProduct);

  // Form state
  const [title, setTitle] = React.useState(initialHubs[0]?.title ?? "");
  const [slug, setSlug] = React.useState(initialHubs[0]?.slug ?? "");
  const [slugTouched, setSlugTouched] = React.useState(Boolean(initialHubs[0]?.slug));
  const [subtitle, setSubtitle] = React.useState(initialHubs[0]?.subtitle ?? "");
  const [badgeText, setBadgeText] = React.useState(initialHubs[0]?.badge_text ?? "Verified Business");
  const [logoUrl, setLogoUrl] = React.useState<string>(initialHubs[0]?.logo_url ?? "");
  const [theme, setTheme] = React.useState<HubThemeId>(initialHubs[0]?.theme ?? "ivory");
  const [layoutStyle, setLayoutStyle] = React.useState<HubLayoutStyle>(initialHubs[0]?.layout_style ?? "list");
  const [footerText, setFooterText] = React.useState(initialHubs[0]?.footer_text ?? "Powered by TapSync");
  const [isActive, setIsActive] = React.useState(initialHubs[0]?.is_active ?? true);
  const [links, setLinks] = React.useState<HubLinkItem[]>(
    initialHubs[0]?.links?.length ? initialHubs[0].links : makeDefaultLinks()
  );

  const [saving, setSaving] = React.useState(false);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const [uploadingQrForId, setUploadingQrForId] = React.useState<string | null>(null);
  const [attachProductId, setAttachProductId] = React.useState("");
  const [attaching, setAttaching] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const activeHub = hubs.find((h) => h.id === editingId) ?? null;
  const effectiveSlug = sanitizeHubSlug(slug || title || "your-shop");
  const publicUrl = buildHubPublicUrl(effectiveSlug || "your-shop", baseUrl);
  const cleanBase = baseUrl.replace(/\/+$/, "");

  // Products currently pointing to the active hub
  const linkedProducts = React.useMemo(() => {
    const slugToCheck = activeHub?.slug || effectiveSlug;
    if (!slugToCheck) return [];
    return productList.filter((p) =>
      (p.destination_url || "").toLowerCase().includes(`/h/${slugToCheck.toLowerCase()}`)
    );
  }, [productList, activeHub, effectiveSlug]);

  // Honor ?productId=... deep links from Products / Client Portal Admin
  React.useEffect(() => {
    const qProdId = searchParams.get("productId");
    const qSlug = searchParams.get("slug");
    if (qSlug) {
      const found = hubs.find((h) => h.slug.toLowerCase() === qSlug.toLowerCase());
      if (found) loadHubIntoForm(found);
    } else if (qProdId) {
      const prod = productList.find((p) => p.id === qProdId);
      if (prod) {
        const match = hubs.find((h) =>
          (prod.destination_url || "").toLowerCase().includes(`/h/${h.slug.toLowerCase()}`)
        );
        if (match) {
          loadHubIntoForm(match);
        } else {
          startNewHub();
          setTitle(prod.name);
          setSlug(sanitizeHubSlug(`${prod.product_code}-${prod.name}`));
          setAttachProductId(prod.id);
          const helperUrl = `${cleanBase}/r/${prod.qr_short_code}`;
          const existingG = googleMap[prod.id] || "";
          setLinks((prev) =>
            prev.map((l) =>
              l.type === "google_review"
                ? { ...l, url: helperUrl, google_review_url: existingG || l.google_review_url }
                : l
            )
          );
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function loadHubIntoForm(hub: SmartHub) {
    setEditingId(hub.id);
    setIsCreating(false);
    setTitle(hub.title);
    setSlug(hub.slug);
    setSlugTouched(true);
    setSubtitle(hub.subtitle ?? "");
    setBadgeText(hub.badge_text ?? "");
    setLogoUrl(hub.logo_url ?? "");
    setTheme(hub.theme);
    setLayoutStyle(hub.layout_style);
    setFooterText(hub.footer_text ?? "");
    setIsActive(hub.is_active);
    setLinks(hub.links ?? []);
    setAttachProductId("");
  }

  function startNewHub() {
    setEditingId(null);
    setIsCreating(true);
    setTitle("");
    setSlug("");
    setSlugTouched(false);
    setSubtitle("");
    setBadgeText("Verified Business");
    setLogoUrl("");
    setTheme("ivory");
    setLayoutStyle("list");
    setFooterText("Powered by TapSync");
    setIsActive(true);
    setLinks(makeDefaultLinks());
    setAttachProductId("");
  }

  function handleAddLink(type: HubLinkType) {
    const meta = getHubLinkMeta(type);
    const next: HubLinkItem = {
      id: `lnk-${type}-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      type,
      label: meta.defaultLabel,
      subtitle: meta.defaultSubtitle,
      url: "",
      highlight: false,
    };
    setLinks((prev) => [...prev, next]);
  }

  function updateLink(id: string, patch: Partial<HubLinkItem>) {
    setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function moveLink(index: number, delta: -1 | 1) {
    setLinks((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }

  function removeLink(id: string) {
    setLinks((prev) => prev.filter((l) => l.id !== id));
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Logo must be under 4 MB.");
      return;
    }
    setUploadingLogo(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `hubs/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from("qr-logos")
        .upload(filePath, file, { cacheControl: "31536000", upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from("qr-logos").getPublicUrl(filePath);
      setLogoUrl(data.publicUrl);
      toast.success("Logo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Logo upload failed");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleUpiQrUpload(linkId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error("UPI QR image must be under 4 MB.");
      return;
    }
    setUploadingQrForId(linkId);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `hubs/upi/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from("qr-logos")
        .upload(filePath, file, { cacheControl: "31536000", upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from("qr-logos").getPublicUrl(filePath);
      updateLink(linkId, { qr_image_url: data.publicUrl });
      toast.success("UPI QR uploaded! Shown inside the Pay with UPI drawer.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "UPI QR upload failed");
    } finally {
      setUploadingQrForId(null);
    }
  }

  async function handleSave() {
    if (!title.trim()) {
      toast.error("Enter business / hub title first.");
      return;
    }
    setSaving(true);
    try {
      const res = await saveSmartHubAction({
        id: isCreating ? undefined : editingId ?? undefined,
        slug: effectiveSlug,
        title,
        subtitle,
        badge_text: badgeText,
        logo_url: logoUrl || null,
        theme,
        layout_style: layoutStyle,
        links,
        footer_text: footerText,
        is_active: isActive,
      });
      if (res.error || !res.hub) {
        toast.error(res.error || "Failed to save hub.");
        return;
      }
      const saved = res.hub;
      setHubs((prev) => {
        const exists = prev.some((h) => h.id === saved.id);
        return exists ? prev.map((h) => (h.id === saved.id ? saved : h)) : [saved, ...prev];
      });
      // If a card was pre-selected while creating a new hub, attach it immediately too!
      if (attachProductId) {
        const att = await attachHubToProductAction(attachProductId, saved.slug);
        if (!att.error && att.hubUrl) {
          setProductList((prev) =>
            prev.map((p) =>
              p.id === attachProductId ? { ...p, destination_url: att.hubUrl! } : p
            )
          );
          toast.success(`Hub saved & linked to ${att.productCode} (Google Review → Smart Dashboard)!`);
          loadHubIntoForm({
            ...saved,
            links: saved.links.map((l) =>
              l.type === "google_review" && att.helperUrl ? { ...l, url: att.helperUrl } : l
            ),
          });
          return;
        }
      }
      loadHubIntoForm(saved);
      toast.success(`Saved! Live at /h/${saved.slug}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(hub: SmartHub) {
    const nextVal = !hub.is_active;
    const res = await toggleSmartHubActiveAction(hub.id, hub.slug, nextVal);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setHubs((prev) => prev.map((h) => (h.id === hub.id ? { ...h, is_active: nextVal } : h)));
    if (editingId === hub.id) setIsActive(nextVal);
    toast.success(nextVal ? "Hub is live" : "Hub paused");
  }

  async function handleDelete(hub: SmartHub) {
    if (!window.confirm(`Delete hub "${hub.title}" (/h/${hub.slug})?`)) return;
    const res = await deleteSmartHubAction(hub.id, hub.slug);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    const remaining = hubs.filter((h) => h.id !== hub.id);
    setHubs(remaining);
    if (editingId === hub.id) {
      if (remaining[0]) loadHubIntoForm(remaining[0]);
      else startNewHub();
    }
    toast.success("Hub deleted");
  }

  async function handleCopyUrl(url: string, key: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      toast.success("Hub link copied! Ready for NFC write or product link.");
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      toast.error("Copy failed");
    }
  }

  async function handleDownloadQr(targetSlug: string) {
    try {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      const url = buildHubPublicUrl(targetSlug, baseUrl);
      const t = HUB_THEMES[theme] ?? HUB_THEMES.ivory;
      const inst = new QRCodeStyling(
        buildQrStylingOptions(
          url,
          {
            ...DEFAULT_QR_CONFIG,
            dotsColor: t.isDark ? "#0f172a" : t.textPrimary,
            cornersSquareColor: t.isDark ? "#0f172a" : t.textPrimary,
            cornersDotColor: t.previewAccent,
            backgroundColor: "#ffffff",
            margin: 16,
            errorCorrectionLevel: "H",
            logoUrl: null,
          },
          1200
        )
      );
      await inst.download({ name: `hub-${targetSlug}-qr`, extension: "png" });
      toast.success("Downloaded 1200px Hub QR (PNG)");
    } catch {
      toast.error("QR download failed");
    }
  }

  async function handleAttachToProduct() {
    if (!activeHub || !attachProductId) return;
    setAttaching(true);
    try {
      const res = await attachHubToProductAction(attachProductId, activeHub.slug);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `${res.productCode} QR & NFC now open /h/${activeHub.slug} — Google Review button auto-routed to Smart Review Dashboard!`
      );
      if (res.hubUrl) {
        setProductList((prev) =>
          prev.map((p) =>
            p.id === attachProductId ? { ...p, destination_url: res.hubUrl! } : p
          )
        );
      }
      if (res.helperUrl) {
        setLinks((prev) =>
          prev.map((l) => (l.type === "google_review" ? { ...l, url: res.helperUrl! } : l))
        );
      }
      setAttachProductId("");
    } finally {
      setAttaching(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Smart Link Hubs
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
              <Sparkles className="h-3 w-3" /> QR &amp; NFC Multi-Link
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Attach Google Review, Instagram, WhatsApp, UPI, Menu &amp; unlimited links to one luxury mobile page — works on both NFC tap and QR scan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={startNewHub}>
            <Plus className="h-4 w-4" /> New Hub
          </Button>
          <Button variant="primary" loading={saving} disabled={tableMissing} onClick={handleSave}>
            <Save className="h-4 w-4" /> {isCreating ? "Create Hub" : "Save Changes"}
          </Button>
        </div>
      </div>

      {/* Missing migration notice */}
      {tableMissing && (
        <Card className="border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <strong>One-time setup needed:</strong> Run{" "}
          <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono">
            supabase/migrations/0005_smart_hubs.sql
          </code>{" "}
          in your Supabase SQL Editor to enable Smart Link Hubs.
        </Card>
      )}

      {/* Existing Hubs Strip */}
      {hubs.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {hubs.map((h) => {
            const selected = !isCreating && editingId === h.id;
            const t = HUB_THEMES[h.theme] ?? HUB_THEMES.ivory;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => loadHubIntoForm(h)}
                className={cn(
                  "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors",
                  selected
                    ? "border-accent bg-accent-soft/60"
                    : "border-border bg-surface hover:bg-surface-muted"
                )}
              >
                <span
                  className="h-6 w-6 rounded-full border border-black/10 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${t.previewBg} 45%, ${t.previewAccent} 100%)`,
                  }}
                />
                <div className="min-w-0">
                  <div className="max-w-[160px] truncate text-xs font-semibold text-foreground">
                    {h.title}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
                    <span>/h/{h.slug}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Eye className="h-2.5 w-2.5" />
                      {h.view_count}
                    </span>
                    {!h.is_active && <span className="text-amber-500">· paused</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Split Builder: Left Editor + Right Live Mobile Preview */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT EDITOR */}
        <div className="space-y-4 xl:col-span-7">
          {/* Active Hub Share / Attach Card */}
          {activeHub && !isCreating && (
            <Card className="p-4 space-y-3 border-accent/30 bg-accent-soft/25">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                    Live Public Hub URL (NFC + QR Ready)
                  </div>
                  <div className="truncate font-mono text-xs font-semibold text-foreground">
                    {buildHubPublicUrl(activeHub.slug, baseUrl)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleCopyUrl(buildHubPublicUrl(activeHub.slug, baseUrl), activeHub.id)
                    }
                  >
                    {copiedKey === activeHub.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copy
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownloadQr(activeHub.slug)}
                  >
                    <Download className="h-3.5 w-3.5" /> Hub QR
                  </Button>
                  <a
                    href={`/h/${activeHub.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open
                  </a>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDelete(activeHub)}
                    title="Delete Hub"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              </div>

              {productList.length > 0 && (
                <div className="space-y-2.5 border-t border-border/70 pt-3">
                  {linkedProducts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-accent">Linked NFC/QR Stand:</span>
                      {linkedProducts.map((lp) => (
                        <span
                          key={lp.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-surface px-2.5 py-0.5 font-mono text-[11px] font-semibold"
                        >
                          {lp.product_code}
                          <Link
                            href={`/portal-admin?productId=${lp.id}`}
                            className="inline-flex items-center gap-0.5 font-sans text-[11px] text-accent hover:underline"
                          >
                            · Portal &amp; Review Setup →
                          </Link>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <span className="shrink-0 text-[11px] font-medium text-muted">
                      Attach to NFC/QR card (auto-links Google Review → Smart Review Dashboard):
                    </span>
                    <div className="flex flex-1 gap-2">
                      <Select
                        value={attachProductId}
                        onChange={(e) => setAttachProductId(e.target.value)}
                        className="h-8.5 flex-1 text-xs"
                      >
                        <option value="">Pick product (TS-0001…)</option>
                        {productList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.product_code} · {p.name}
                          </option>
                        ))}
                      </Select>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={!attachProductId}
                        loading={attaching}
                        onClick={handleAttachToProduct}
                      >
                        <Link2 className="h-3.5 w-3.5" /> Link Card
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Profile & Theme */}
          <Card className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                {isCreating ? "Create New Link Hub" : "Hub Details & Design"}
              </h2>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted">{isActive ? "Active" : "Paused"}</span>
                <Switch
                  checked={isActive}
                  onCheckedChange={(v) => {
                    setIsActive(v);
                    if (activeHub && !isCreating) handleToggleActive(activeHub);
                  }}
                  label="Hub active"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Business / Brand Name *</Label>
                <Input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!slugTouched) setSlug(sanitizeHubSlug(e.target.value));
                  }}
                  placeholder="e.g. Royal Chai Cafe"
                />
              </div>
              <div>
                <Label>Short URL Slug (/h/…)</Label>
                <Input
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(sanitizeHubSlug(e.target.value));
                  }}
                  placeholder="royal-chai-cafe"
                  className="font-mono text-xs"
                />
                <div className="mt-1 truncate font-mono text-[10px] text-muted">
                  {publicUrl}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Subtitle / Tagline</Label>
                <Input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Raipur · Open 9 AM – 11 PM"
                />
              </div>
              <div>
                <Label>Top Badge (optional)</Label>
                <Input
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder="Verified Business"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Logo URL or Upload</Label>
                <div className="flex gap-2">
                  <Input
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://... or upload →"
                    className="text-xs"
                  />
                  <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted">
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploadingLogo ? "…" : "Upload"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                  </label>
                </div>
              </div>
              <div>
                <Label>Footer Branding (optional)</Label>
                <Input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="Powered by synchAD"
                />
              </div>
            </div>

            {/* Theme Swatches */}
            <div>
              <Label>Theme Style</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(HUB_THEMES) as HubThemeId[]).map((tid) => {
                  const t = HUB_THEMES[tid];
                  const active = theme === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => setTheme(tid)}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors",
                        active
                          ? "border-accent bg-accent-soft/50 ring-1 ring-accent/40"
                          : "border-border bg-surface hover:bg-surface-muted/60"
                      )}
                    >
                      <span
                        className="h-6 w-6 shrink-0 rounded-full border border-black/15 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${t.previewBg} 45%, ${t.previewAccent} 100%)`,
                        }}
                      />
                      <span className="text-xs font-medium text-foreground">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Layout Switcher */}
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="text-xs font-medium text-foreground">Button Layout</span>
              <div className="inline-flex rounded-lg border border-border bg-surface-muted/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setLayoutStyle("list")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    layoutStyle === "list"
                      ? "bg-foreground text-background"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  <List className="h-3.5 w-3.5" /> List
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutStyle("bento")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    layoutStyle === "bento"
                      ? "bg-foreground text-background"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> Bento Grid
                </button>
              </div>
            </div>
          </Card>

          {/* Links Manager */}
          <Card className="p-4 space-y-3.5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Attached Links ({links.length})
              </h2>
              <p className="text-[11px] text-muted">
                Quick-add as many pages as you want. Star any link to highlight it at the top!
              </p>
            </div>

            {/* Quick-Add Platform Pills */}
            <div className="flex flex-wrap gap-1.5">
              {HUB_LINK_TYPES.map((m) => (
                <button
                  key={m.type}
                  type="button"
                  onClick={() => handleAddLink(m.type)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-accent hover:bg-accent-soft/50"
                >
                  <HubLinkGlyph type={m.type} className="h-3 w-3 text-accent" />
                  + {m.label}
                </button>
              ))}
            </div>

            {/* Editable Link Rows */}
            <div className="space-y-2.5">
              {links.map((item, idx) => {
                const meta = getHubLinkMeta(item.type);
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "rounded-xl border p-3 space-y-2 transition-colors",
                      item.highlight
                        ? "border-amber-500/40 bg-amber-500/5"
                        : "border-border bg-surface-muted/25"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-lg"
                          style={{ background: meta.iconBg, color: meta.iconColor }}
                        >
                          <HubLinkGlyph type={item.type} className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-foreground">{meta.label}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateLink(item.id, { highlight: !item.highlight })}
                          title={item.highlight ? "Remove highlight" : "Highlight at top"}
                          className={cn(
                            "flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors",
                            item.highlight
                              ? "border-amber-500/50 bg-amber-500/15 text-amber-500"
                              : "border-border bg-surface text-muted hover:text-foreground"
                          )}
                        >
                          <Star className="h-3.5 w-3.5" fill={item.highlight ? "currentColor" : "none"} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveLink(idx, -1)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted hover:text-foreground disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === links.length - 1}
                          onClick={() => moveLink(idx, 1)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted hover:text-foreground disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeLink(item.id)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input
                        value={item.label}
                        onChange={(e) => updateLink(item.id, { label: e.target.value })}
                        placeholder="Button title"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={item.subtitle || ""}
                        onChange={(e) => updateLink(item.id, { subtitle: e.target.value })}
                        placeholder="Short subtitle (optional)"
                        className="h-8 text-xs"
                      />
                    </div>
                    <Input
                      value={item.url}
                      onChange={(e) => updateLink(item.id, { url: e.target.value })}
                      placeholder={meta.placeholder}
                      className="h-8 font-mono text-[11px]"
                    />
                    {item.type === "google_review" && (() => {
                      const codeMatch = (item.url || "").match(/\/r\/([a-z0-9_-]+)/i);
                      const cardFromUrl = codeMatch?.[1]
                        ? productList.find(
                            (p) =>
                              p.qr_short_code.toLowerCase() === codeMatch[1].toLowerCase() ||
                              p.nfc_short_code.toLowerCase() === codeMatch[1].toLowerCase()
                          ) ?? null
                        : null;
                      const matchedCard = linkedProducts[0] ?? cardFromUrl;
                      const effectiveGoogleDest =
                        item.google_review_url !== undefined
                          ? item.google_review_url
                          : matchedCard
                            ? googleMap[matchedCard.id] || ""
                            : "";

                      return (
                        <div className="space-y-2 rounded-xl border border-accent/25 bg-accent-soft/50 p-3 text-[11px]">
                          <div>
                            <label className="mb-1 block font-semibold text-foreground">
                              Final Destination Google Review URL (opened after 4–5★ AI Review copy):
                            </label>
                            <Input
                              value={effectiveGoogleDest}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateLink(item.id, { google_review_url: val });
                                if (matchedCard) {
                                  setGoogleMap((prev) => ({ ...prev, [matchedCard.id]: val }));
                                }
                              }}
                              placeholder="https://g.page/r/.../review  OR  https://search.google.com/local/writereview?placeid=..."
                              className="h-8 bg-surface font-mono text-[11px]"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <span className="text-muted">
                              {matchedCard ? (
                                <>
                                  Step 1: Opens{" "}
                                  <code className="font-mono text-accent">
                                    /r/{matchedCard.qr_short_code}
                                  </code>{" "}
                                  ({matchedCard.product_code}) → Step 2: 4–5★ opens the Google link above!
                                </>
                              ) : (
                                <>
                                  Select which NFC/QR card this Hub belongs to so Step 1 opens its Smart Review Dashboard:
                                </>
                              )}
                            </span>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {matchedCard ? (
                                <Link
                                  href={`/portal-admin?productId=${matchedCard.id}&tab=profiles`}
                                  className="inline-flex h-7 items-center gap-1 rounded-full bg-accent px-2.5 text-[10.5px] font-semibold text-white hover:opacity-90"
                                >
                                  <UserCheck className="h-3 w-3" /> AI Category &amp; Keywords →
                                </Link>
                              ) : (
                                <select
                                  value=""
                                  onChange={(e) => {
                                    const prod = productList.find((p) => p.id === e.target.value);
                                    if (!prod) return;
                                    setAttachProductId(prod.id);
                                    updateLink(item.id, {
                                      url: `${cleanBase}/r/${prod.qr_short_code}`,
                                      google_review_url:
                                        item.google_review_url || googleMap[prod.id] || "",
                                    });
                                    toast.success(
                                      `Linked to ${prod.product_code} (/r/${prod.qr_short_code})!`
                                    );
                                  }}
                                  className="h-7 rounded-full border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-foreground"
                                >
                                  <option value="">Pick Card (TS-0001…)</option>
                                  {productList.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.product_code} · {p.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                    {item.type === "upi" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-indigo-500/35 bg-indigo-500/5 px-2.5 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.qr_image_url ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.qr_image_url}
                                alt="UPI QR"
                                className="h-9 w-9 rounded border border-border bg-white object-contain"
                              />
                              <span className="truncate text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                UPI QR PNG attached
                              </span>
                            </>
                          ) : (
                            <span className="text-[11px] text-muted">
                              Optional: Upload PhonePe / GPay / Paytm QR PNG
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-foreground hover:bg-surface-muted">
                            <ImagePlus className="h-3 w-3" />
                            {uploadingQrForId === item.id ? "Uploading…" : item.qr_image_url ? "Replace QR" : "Upload QR"}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleUpiQrUpload(item.id, e)}
                            />
                          </label>
                          {item.qr_image_url && (
                            <button
                              type="button"
                              onClick={() => updateLink(item.id, { qr_image_url: undefined })}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-muted hover:text-rose-500"
                              title="Remove UPI QR"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {links.length === 0 && (
                <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted">
                  Click any platform button above to add links.
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* RIGHT: LIVE PHONE PREVIEW */}
        <div className="xl:col-span-5">
          <div className="xl:sticky xl:top-20 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                <span className="relative flex h-2 w-2 items-center justify-center">
                  <span className="animate-live-breath absolute inline-flex h-full w-full rounded-full bg-accent" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                </span>
                <Smartphone className="h-4 w-4 text-accent" /> Live Customer Preview
              </span>
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] text-muted">
                /h/{effectiveSlug}
              </span>
            </div>

            {/* Ambient Stage Showcase Frame */}
            <div className="relative overflow-hidden rounded-[34px] border border-border bg-surface-muted/55 p-5 shadow-inner">
              {/* Soft moving stage lights behind the phone */}
              <div
                aria-hidden="true"
                className="animate-aurora-a pointer-events-none absolute -top-16 -left-12 h-56 w-56 rounded-full opacity-70"
                style={{
                  background: "radial-gradient(circle, var(--ambient-1) 0%, transparent 70%)",
                }}
              />
              <div
                aria-hidden="true"
                className="animate-aurora-b pointer-events-none absolute -right-12 -bottom-16 h-60 w-60 rounded-full opacity-80"
                style={{
                  background: "radial-gradient(circle, var(--ambient-2) 0%, transparent 70%)",
                }}
              />

              {/* Titanium Bezel Phone */}
              <div className="relative mx-auto w-full max-w-[348px] rounded-[46px] border-[7px] border-[#1c1d22] bg-[#121317] p-[3px] shadow-[0_30px_70px_-18px_rgba(0,0,0,0.52),0_0_0_1px_rgba(255,255,255,0.12)_inset]">
                {/* Dynamic Island */}
                <div className="pointer-events-none absolute top-3.5 left-1/2 z-30 flex h-5 w-24 -translate-x-1/2 items-center justify-end rounded-full bg-black px-2.5 shadow-md">
                  <span className="h-2 w-2 rounded-full bg-[#1a2c38] ring-1 ring-white/10" />
                </div>
                <div className="h-[624px] overflow-y-auto rounded-[37px]">
                  <HubView
                    preview
                    hub={{
                      title: title || "Royal Chai Cafe",
                      subtitle: subtitle || "Raipur · Open 9 AM – 11 PM",
                      badge_text: badgeText,
                      logo_url: logoUrl || null,
                      theme,
                      layout_style: layoutStyle,
                      links,
                      footer_text: footerText,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
