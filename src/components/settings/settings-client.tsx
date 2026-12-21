"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Save,
  Globe,
  Trash2,
  ShieldCheck,
  KeyRound,
  Palette,
  QrCode,
  Tag,
  Activity,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Database,
  Lock,
  LogOut,
  Sparkles,
  Eye,
  EyeOff,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { usePwaInstall } from "@/components/pwa-provider";
import {
  ACCENT_THEMES,
  applyAccentCssVars,
  type AccentId,
} from "@/components/theme-provider";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
  Switch,
  Badge,
} from "@/components/ui/primitives";
import {
  clearWorkspaceDataAction,
  deleteQrPresetAction,
  exportWorkspaceBackupAction,
  getEnvConfigStatusAction,
  runHealthDiagnosticsAction,
  updateLocalEnvConfigAction,
  updateWorkspaceSettingsAction,
} from "@/lib/actions";
import { BUILT_IN_QR_DESIGNS, DEFAULT_QR_CONFIG, PRODUCT_TYPES } from "@/lib/constants";
import { buildQrStylingOptions } from "@/lib/qr-export";
import type {
  AdminUser,
  ProductType,
  QrConfig,
  QrCornerDotType,
  QrCornerSquareType,
  QrDotType,
  QrPreset,
  WorkspaceSettings,
} from "@/types/database";

type SettingsTab = "general" | "qr" | "pricing" | "env" | "account";

export function SettingsClient({
  settings,
  presets: initialPresets,
  admin,
  baseUrl,
}: {
  settings: WorkspaceSettings;
  presets: QrPreset[];
  admin: AdminUser;
  baseUrl: string;
}) {
  const router = useRouter();
  const { canInstall, isInstalled, isIos, promptInstall } = usePwaInstall();
  const [tab, setTab] = React.useState<SettingsTab>("general");

  // General state
  const [brandName, setBrandName] = React.useState(settings.brand_name);
  const [prefix, setPrefix] = React.useState(settings.product_prefix);
  const [currencyCode, setCurrencyCode] = React.useState(settings.currency_code);
  const [currencySymbol, setCurrencySymbol] = React.useState(settings.currency_symbol);
  const [accentId, setAccentId] = React.useState<AccentId>("teal");

  // Pricing state
  const [defaultPrices, setDefaultPrices] = React.useState<
    Record<ProductType, { selling: number; cost: number }>
  >(settings.default_prices);

  // QR defaults state
  const [defaultQr, setDefaultQr] = React.useState<QrConfig>({
    ...DEFAULT_QR_CONFIG,
    ...(settings.default_qr_config ?? {}),
  });
  const [presets, setPresets] = React.useState<QrPreset[]>(initialPresets);
  const qrPreviewRef = React.useRef<HTMLDivElement>(null);

  // Env & API state
  const [envStatus, setEnvStatus] = React.useState<
    Awaited<ReturnType<typeof getEnvConfigStatusAction>> | null
  >(null);
  const [envAppUrl, setEnvAppUrl] = React.useState("");
  const [envRedirectUrl, setEnvRedirectUrl] = React.useState("");
  const [envSupaUrl, setEnvSupaUrl] = React.useState("");
  const [envAnonKey, setEnvAnonKey] = React.useState("");
  const [envServiceKey, setEnvServiceKey] = React.useState("");
  const [envSalt, setEnvSalt] = React.useState("");
  const [savingEnv, setSavingEnv] = React.useState(false);

  // Diagnostics state
  const [diag, setDiag] = React.useState<
    Awaited<ReturnType<typeof runHealthDiagnosticsAction>> | null
  >(null);
  const [diagLoading, setDiagLoading] = React.useState(false);

  // Account & Backup state
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showNewPass, setShowNewPass] = React.useState(false);
  const [changingPass, setChangingPass] = React.useState(false);
  const [backingUp, setBackingUp] = React.useState(false);
  const [clearingScope, setClearingScope] = React.useState<
    "scans_only" | "products_and_batches" | "full_business" | null
  >(null);
  const [saving, setSaving] = React.useState(false);

  async function handleClearDatabase(
    scope: "scans_only" | "products_and_batches" | "full_business",
    label: string
  ) {
    const confirmWord = scope === "scans_only" ? "RESET" : "CLEAR";
    const typed = window.prompt(
      `⚠ ${label}\n\nThis action cannot be undone. Type ${confirmWord} to confirm:`
    );
    if (typed?.trim().toUpperCase() !== confirmWord) {
      if (typed !== null) toast.error(`Confirmation cancelled (expected ${confirmWord})`);
      return;
    }
    setClearingScope(scope);
    const res = await clearWorkspaceDataAction(scope);
    setClearingScope(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.message || "Database cleared");
      setDiag(null);
      router.refresh();
    }
  }

  React.useEffect(() => {
    const saved = (localStorage.getItem("tapsync-accent") as AccentId) || "teal";
    setAccentId(saved);
  }, []);

  React.useEffect(() => {
    if (tab !== "env") return;
    getEnvConfigStatusAction()
      .then((res) => {
        setEnvStatus(res);
        setEnvAppUrl(res.values.NEXT_PUBLIC_APP_URL || baseUrl);
        setEnvRedirectUrl(res.values.REDIRECT_BASE_URL || baseUrl);
        setEnvSupaUrl(res.values.NEXT_PUBLIC_SUPABASE_URL || "");
      })
      .catch(() => {});
  }, [tab, baseUrl]);

  React.useEffect(() => {
    if (tab !== "qr") return;
    let active = true;
    (async () => {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      if (!active || !qrPreviewRef.current) return;
      const qr = new QRCodeStyling(
        buildQrStylingOptions(`${baseUrl}/q/preview`, defaultQr, 210)
      );
      qrPreviewRef.current.innerHTML = "";
      qr.append(qrPreviewRef.current);
    })();
    return () => {
      active = false;
    };
  }, [tab, defaultQr, baseUrl]);

  function handleSelectAccent(id: AccentId) {
    setAccentId(id);
    localStorage.setItem("tapsync-accent", id);
    applyAccentCssVars(id);
    window.dispatchEvent(new Event("tapsync-accent-change"));
    toast.success(`Theme accent switched to ${ACCENT_THEMES.find((t) => t.id === id)?.label}`);
  }

  async function handleSaveWorkspace() {
    setSaving(true);
    const res = await updateWorkspaceSettingsAction({
      brand_name: brandName,
      product_prefix: prefix,
      currency_code: currencyCode,
      currency_symbol: currencySymbol,
      default_qr_config: defaultQr,
      default_prices: defaultPrices,
    });
    setSaving(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Settings saved");
      router.refresh();
    }
  }

  async function handleDeletePreset(id: string) {
    const res = await deleteQrPresetAction(id);
    if (res.error) toast.error(res.error);
    else {
      setPresets((prev) => prev.filter((p) => p.id !== id));
      toast.success("Preset removed");
    }
  }

  async function handleRunDiagnostics() {
    setDiagLoading(true);
    try {
      const res = await runHealthDiagnosticsAction();
      setDiag(res);
      if (res.ok) toast.success(`All checks passed in ${res.latencyMs}ms`);
      else toast.error(res.error || "Some health checks failed");
    } catch {
      toast.error("Diagnostics failed");
    } finally {
      setDiagLoading(false);
    }
  }

  async function handleSaveEnv(e: React.FormEvent) {
    e.preventDefault();
    setSavingEnv(true);
    const res = await updateLocalEnvConfigAction({
      NEXT_PUBLIC_APP_URL: envAppUrl,
      REDIRECT_BASE_URL: envRedirectUrl,
      NEXT_PUBLIC_SUPABASE_URL: envSupaUrl,
      ...(envAnonKey.trim() ? { NEXT_PUBLIC_SUPABASE_ANON_KEY: envAnonKey.trim() } : {}),
      ...(envServiceKey.trim() ? { SUPABASE_SERVICE_ROLE_KEY: envServiceKey.trim() } : {}),
      ...(envSalt.trim() ? { ANALYTICS_HASH_SALT: envSalt.trim() } : {}),
    });
    setSavingEnv(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Updated .env.local (${res.updatedKeys?.join(", ")}). Restart dev server to apply.`
    );
    setEnvAnonKey("");
    setEnvServiceKey("");
    setEnvSalt("");
    const refreshed = await getEnvConfigStatusAction();
    setEnvStatus(refreshed);
  }

  async function handleCopyEnvBlock() {
    const lines = [
      `NEXT_PUBLIC_APP_URL=${envAppUrl || baseUrl}`,
      `REDIRECT_BASE_URL=${envRedirectUrl || baseUrl}`,
      `NEXT_PUBLIC_SUPABASE_URL=${envSupaUrl || ""}`,
      envAnonKey.trim() ? `NEXT_PUBLIC_SUPABASE_ANON_KEY=${envAnonKey.trim()}` : "# NEXT_PUBLIC_SUPABASE_ANON_KEY=<keep existing>",
      envServiceKey.trim() ? `SUPABASE_SERVICE_ROLE_KEY=${envServiceKey.trim()}` : "# SUPABASE_SERVICE_ROLE_KEY=<keep existing>",
      envSalt.trim() ? `ANALYTICS_HASH_SALT=${envSalt.trim()}` : "# ANALYTICS_HASH_SALT=<keep existing>",
    ].join("\n");
    await navigator.clipboard.writeText(lines);
    toast.success("Copied .env block for Vercel / hosting");
  }

  function handleGenerateSalt() {
    const arr = new Uint8Array(24);
    crypto.getRandomValues(arr);
    const hex = Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
    setEnvSalt(hex);
    toast.info("Generated new random analytics salt — click Save to apply");
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setChangingPass(true);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPass(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Admin password updated!");
      setNewPassword("");
      setConfirmPassword("");
    }
  }

  async function handleSignOutAll() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut({ scope: "global" });
    toast.success("Signed out from all devices");
    router.push("/login");
    router.refresh();
  }

  async function handleBackupDownload() {
    setBackingUp(true);
    try {
      const data = await exportWorkspaceBackupAction();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tapsync-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Full workspace backup downloaded (JSON)");
    } catch {
      toast.error("Backup export failed");
    } finally {
      setBackingUp(false);
    }
  }

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "general", label: "General & Theme", icon: Palette },
    { id: "qr", label: "QR Defaults", icon: QrCode },
    { id: "pricing", label: "Pricing Rules", icon: Tag },
    { id: "env", label: "Environment & API", icon: KeyRound },
    { id: "account", label: "Account & Backup", icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Customize branding, theme colors, QR defaults, pricing, environment variables, and backups.
          </p>
        </div>
        {(tab === "general" || tab === "qr" || tab === "pricing") && (
          <Button variant="primary" loading={saving} onClick={handleSaveWorkspace}>
            <Save className="h-4 w-4" /> Save All Settings
          </Button>
        )}
      </div>

      {/* Animated Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border pb-px">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active ? "text-accent" : "text-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {active && (
                <motion.span
                  layoutId="settings-tab-underline"
                  transition={{ type: "spring", stiffness: 450, damping: 34 }}
                  className="absolute right-2 bottom-0 left-2 h-0.5 rounded-full bg-accent"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: General & Theme */}
      {tab === "general" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-7 space-y-5">
            <h2 className="text-sm font-semibold text-foreground">Workspace Identity</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="s-brand">Brand name</Label>
                <Input
                  id="s-brand"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="s-prefix">Product ID prefix</Label>
                <Input
                  id="s-prefix"
                  maxLength={6}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                  className="font-mono"
                />
                <p className="mt-1 text-[11px] text-muted">
                  Next products will generate like <code className="font-mono">{prefix || "TS"}-0042</code>
                </p>
              </div>
              <div>
                <Label htmlFor="s-cc">Currency code</Label>
                <Input
                  id="s-cc"
                  maxLength={3}
                  value={currencyCode}
                  onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="s-cs">Currency symbol</Label>
                <Input
                  id="s-cs"
                  maxLength={4}
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                />
              </div>
            </div>
          </Card>

          <Card className="p-6 lg:col-span-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" /> Live UI Accent Color
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Changes buttons, active tabs, pills &amp; highlights instantly across the app.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {ACCENT_THEMES.map((theme) => {
                const active = accentId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectAccent(theme.id)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all active:scale-95 ${
                      active
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface-muted/40 text-foreground hover:border-border-strong"
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full ring-2 ring-black/10"
                      style={{ backgroundColor: theme.swatch }}
                    />
                    {theme.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5 text-xs">
              <div className="text-[11px] font-medium text-muted">Active Redirect Base URL</div>
              <code className="mt-1 block truncate font-mono font-semibold text-foreground">
                {baseUrl}
              </code>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: QR Defaults */}
      {tab === "qr" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-4 flex flex-col items-center justify-center gap-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">
              Default Style Preview
            </div>
            <div
              className="rounded-2xl border border-border p-4 shadow-inner"
              style={{ backgroundColor: defaultQr.backgroundColor }}
            >
              <div ref={qrPreviewRef} className="h-[210px] w-[210px]" />
            </div>
            <p className="text-center text-[11px] text-muted">
              Every newly created product &amp; bulk batch automatically starts with this style.
            </p>
          </Card>

          <Card className="p-6 lg:col-span-8 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <Label>Dot shape</Label>
                <Select
                  value={defaultQr.dotsType}
                  onChange={(e) =>
                    setDefaultQr((d) => ({ ...d, dotsType: e.target.value as QrDotType }))
                  }
                >
                  <option value="rounded">Rounded</option>
                  <option value="dots">Dots</option>
                  <option value="classy">Classy</option>
                  <option value="classy-rounded">Classy Rounded</option>
                  <option value="extra-rounded">Extra Rounded</option>
                  <option value="square">Square</option>
                </Select>
              </div>
              <div>
                <Label>Corner frame</Label>
                <Select
                  value={defaultQr.cornersSquareType}
                  onChange={(e) =>
                    setDefaultQr((d) => ({
                      ...d,
                      cornersSquareType: e.target.value as QrCornerSquareType,
                    }))
                  }
                >
                  <option value="extra-rounded">Rounded</option>
                  <option value="dot">Circle</option>
                  <option value="square">Square</option>
                </Select>
              </div>
              <div>
                <Label>Corner dot</Label>
                <Select
                  value={defaultQr.cornersDotType}
                  onChange={(e) =>
                    setDefaultQr((d) => ({
                      ...d,
                      cornersDotType: e.target.value as QrCornerDotType,
                    }))
                  }
                >
                  <option value="dot">Dot</option>
                  <option value="square">Square</option>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-surface-muted/35 px-4 py-2.5 text-xs">
              <span className="font-medium text-foreground">Enable Gradient Dots</span>
              <Switch
                checked={defaultQr.useGradient}
                onCheckedChange={(v) => setDefaultQr((d) => ({ ...d, useGradient: v }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {!defaultQr.useGradient ? (
                <MiniColor
                  label="Dots Color"
                  value={defaultQr.dotsColor}
                  onChange={(v) => setDefaultQr((d) => ({ ...d, dotsColor: v }))}
                />
              ) : (
                <>
                  <MiniColor
                    label="Gradient 1"
                    value={defaultQr.gradientColor1}
                    onChange={(v) => setDefaultQr((d) => ({ ...d, gradientColor1: v }))}
                  />
                  <MiniColor
                    label="Gradient 2"
                    value={defaultQr.gradientColor2}
                    onChange={(v) => setDefaultQr((d) => ({ ...d, gradientColor2: v }))}
                  />
                </>
              )}
              <MiniColor
                label="Background"
                value={defaultQr.backgroundColor}
                onChange={(v) => setDefaultQr((d) => ({ ...d, backgroundColor: v }))}
              />
              <MiniColor
                label="Corner Frame"
                value={defaultQr.cornersSquareColor}
                onChange={(v) => setDefaultQr((d) => ({ ...d, cornersSquareColor: v }))}
              />
              <MiniColor
                label="Corner Dot"
                value={defaultQr.cornersDotColor}
                onChange={(v) => setDefaultQr((d) => ({ ...d, cornersDotColor: v }))}
              />
            </div>

            {/* Built-in Quick Designs */}
            <div className="border-t border-border pt-4">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
                Quick Designs ({BUILT_IN_QR_DESIGNS.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {BUILT_IN_QR_DESIGNS.map((design) => (
                  <button
                    key={design.id}
                    type="button"
                    onClick={() => {
                      setDefaultQr({ ...design.config });
                      toast.info(`Loaded "${design.name}" — click Save All Settings`);
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-muted/40 px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:border-accent active:scale-95"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{
                        background: design.config.useGradient
                          ? `linear-gradient(135deg, ${design.config.gradientColor1}, ${design.config.gradientColor2})`
                          : design.config.dotsColor,
                      }}
                    />
                    {design.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Saved Presets Manager */}
            <div className="border-t border-border pt-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                Saved QR Presets ({presets.length})
              </h3>
              {presets.length === 0 ? (
                <p className="text-xs text-muted">
                  Save custom presets from any product&apos;s QR Studio tab.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {presets.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDefaultQr({ ...DEFAULT_QR_CONFIG, ...p.config });
                          toast.info(`Loaded "${p.name}" as default — click Save All Settings`);
                        }}
                        className="flex cursor-pointer items-center gap-2.5 text-left font-medium text-foreground hover:text-accent"
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/10"
                          style={{
                            backgroundColor: p.config.useGradient
                              ? p.config.gradientColor2
                              : p.config.dotsColor,
                          }}
                        />
                        {p.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePreset(p.id)}
                        className="cursor-pointer text-muted hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: Pricing Rules */}
      {tab === "pricing" && (
        <Card className="p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Default Selling &amp; Cost Prices
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Auto-fills whenever you create a new product or generate a bulk batch.
            </p>
          </div>
          <div className="space-y-2.5">
            {PRODUCT_TYPES.map((t) => {
              const entry = defaultPrices?.[t.value] ?? { selling: 499, cost: 120 };
              const profit = entry.selling - entry.cost;
              const margin = entry.selling > 0 ? Math.round((profit / entry.selling) * 100) : 0;
              return (
                <div
                  key={t.value}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-muted/35 p-3.5 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-4 flex items-center gap-2">
                    <Badge className={t.badgeClass}>{t.shortLabel}</Badge>
                    <span className="text-xs font-medium text-foreground">{t.label}</span>
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-2">
                    <span className="text-[11px] text-muted w-10">Sell</span>
                    <Input
                      type="number"
                      min="0"
                      value={entry.selling}
                      onChange={(e) =>
                        setDefaultPrices((prev) => ({
                          ...prev,
                          [t.value]: { ...entry, selling: Number(e.target.value) || 0 },
                        }))
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-2">
                    <span className="text-[11px] text-muted w-10">Cost</span>
                    <Input
                      type="number"
                      min="0"
                      value={entry.cost}
                      onChange={(e) =>
                        setDefaultPrices((prev) => ({
                          ...prev,
                          [t.value]: { ...entry, cost: Number(e.target.value) || 0 },
                        }))
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2 text-right font-mono text-xs tabular-nums">
                    <span
                      className={
                        profit >= 0
                          ? "font-semibold text-emerald-600 dark:text-emerald-400"
                          : "font-semibold text-rose-500"
                      }
                    >
                      {margin}% margin
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* TAB 4: Environment & API Keys */}
      {tab === "env" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Globe className="h-4 w-4 text-accent" /> Environment Variables &amp; API Keys
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Secret keys are write-only (masked) and never exposed in browser HTML.
                </p>
              </div>
              {envStatus && (
                <Badge
                  className={
                    envStatus.canEditLocalFile
                      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  }
                >
                  {envStatus.canEditLocalFile ? "Local .env.local editable" : "Vercel (read-only)"}
                </Badge>
              )}
            </div>

            {envStatus && !envStatus.canEditLocalFile && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Running on <strong>Vercel</strong> — hosting environment variables are encrypted and read-only at runtime. Edit below, click <strong>Copy .env Block</strong>, paste into Vercel → <strong>Settings → Environment Variables</strong>, and redeploy.
                </span>
              </div>
            )}

            <form onSubmit={handleSaveEnv} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label>NEXT_PUBLIC_APP_URL</Label>
                  <Input
                    value={envAppUrl}
                    onChange={(e) => setEnvAppUrl(e.target.value)}
                    placeholder="https://tap.yourdomain.com"
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <Label>REDIRECT_BASE_URL</Label>
                  <Input
                    value={envRedirectUrl}
                    onChange={(e) => setEnvRedirectUrl(e.target.value)}
                    placeholder="https://tap.yourdomain.com"
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <Label>NEXT_PUBLIC_SUPABASE_URL</Label>
                <Input
                  value={envSupaUrl}
                  onChange={(e) => setEnvSupaUrl(e.target.value)}
                  placeholder="https://your-project.supabase.co"
                  className="font-mono text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label className="mb-0">NEXT_PUBLIC_SUPABASE_ANON_KEY</Label>
                  <span className="font-mono text-[10px] text-muted">
                    {envStatus?.values.hasAnonKey
                      ? `Current: ${envStatus.values.NEXT_PUBLIC_SUPABASE_ANON_KEY_MASKED}`
                      : "Not set"}
                  </span>
                </div>
                <Input
                  type="password"
                  autoComplete="new-password"
                  name="tapsync-anon-key-input"
                  value={envAnonKey}
                  onChange={(e) => setEnvAnonKey(e.target.value)}
                  placeholder="Paste new key to replace (leave empty to keep current)"
                  className="font-mono text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label className="mb-0">SUPABASE_SERVICE_ROLE_KEY</Label>
                  <span className="font-mono text-[10px] text-muted">
                    {envStatus?.values.hasServiceKey
                      ? `Current: ${envStatus.values.SUPABASE_SERVICE_ROLE_KEY_MASKED}`
                      : "Not set"}
                  </span>
                </div>
                <Input
                  type="password"
                  autoComplete="new-password"
                  name="tapsync-service-key-input"
                  value={envServiceKey}
                  onChange={(e) => setEnvServiceKey(e.target.value)}
                  placeholder="Paste rotated secret to replace (leave empty to keep)"
                  className="font-mono text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label className="mb-0">ANALYTICS_HASH_SALT</Label>
                  <button
                    type="button"
                    onClick={handleGenerateSalt}
                    className="cursor-pointer text-[11px] font-medium text-accent hover:underline"
                  >
                    Generate random
                  </button>
                </div>
                <Input
                  type="password"
                  autoComplete="new-password"
                  name="tapsync-salt-input"
                  value={envSalt}
                  onChange={(e) => setEnvSalt(e.target.value)}
                  placeholder={
                    envStatus?.values.hasAnalyticsSalt
                      ? `Current: ${envStatus.values.ANALYTICS_HASH_SALT_MASKED}`
                      : "Long random salt"
                  }
                  className="font-mono text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                {envStatus?.canEditLocalFile && (
                  <Button type="submit" variant="primary" loading={savingEnv}>
                    <Save className="h-4 w-4" /> Save to .env.local
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={handleCopyEnvBlock}>
                  <Copy className="h-4 w-4" /> Copy .env Block
                </Button>
              </div>
            </form>
          </Card>

          {/* Live Health Diagnostics */}
          <Card className="p-6 lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Activity className="h-4 w-4 text-accent" /> System Diagnostics
                </h2>
                <p className="text-xs text-muted">Live Supabase &amp; redirect health check</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                loading={diagLoading}
                onClick={handleRunDiagnostics}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Test Live
              </Button>
            </div>

            {!diag ? (
              <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted">
                Click <strong>Test Live</strong> to verify database, storage buckets, and HTTP 307 redirect RPC latency.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-surface-muted/60 px-3.5 py-2.5 text-xs">
                  <span className="text-muted">Round-trip latency</span>
                  <span className="font-mono font-semibold text-foreground">
                    {diag.latencyMs} ms
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <DiagRow label="PostgreSQL Database" ok={diag.checks.database} />
                  <DiagRow label="Redirect RPC (resolve_and_log_scan)" ok={diag.checks.redirectRpc} />
                  <DiagRow label="Storage Bucket: qr-logos" ok={diag.checks.qrLogosBucket} />
                  <DiagRow label="Storage Bucket: print-templates" ok={diag.checks.printTemplatesBucket} />
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center tabular-nums">
                  <StatMini label="Products" value={diag.counts.products} />
                  <StatMini label="Customers" value={diag.counts.customers} />
                  <StatMini label="Batches" value={diag.counts.batches} />
                  <StatMini label="Scan Logs" value={diag.counts.scanEvents} />
                  <StatMini label="Templates" value={diag.counts.printTemplates} />
                  <StatMini label="Presets" value={diag.counts.qrPresets} />
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 5: Account & Backup */}
      {tab === "account" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-6 space-y-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Lock className="h-4 w-4 text-accent" /> Change Admin Password
            </h2>
            <p className="text-xs text-muted">
              Signed in as <strong className="text-foreground">{admin.email}</strong> ({admin.role})
            </p>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <Label>New password (min 8 chars)</Label>
                <div className="relative">
                  <Input
                    type={showNewPass ? "text" : "password"}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((v) => !v)}
                    aria-label={showNewPass ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground"
                  >
                    {showNewPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <Label>Confirm new password</Label>
                <Input
                  type={showNewPass ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="submit" variant="primary" loading={changingPass}>
                  Update Password
                </Button>
                <Button type="button" variant="outline" onClick={handleSignOutAll}>
                  <LogOut className="h-4 w-4" /> Sign Out All Devices
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-6 lg:col-span-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Database className="h-4 w-4 text-accent" /> Workspace Backup (JSON)
              </h2>
              <p className="text-xs leading-relaxed text-muted">
                Download a complete snapshot of your products, dynamic links, QR configs, customers, batches, presets, print templates, and workspace settings as a single JSON file.
              </p>
              <Button
                variant="outline"
                loading={backingUp}
                onClick={handleBackupDownload}
              >
                <Download className="h-4 w-4" /> Download Full Backup (JSON)
              </Button>
            </div>

            <div className="rounded-xl border border-accent/25 bg-accent-soft/50 p-4 text-xs space-y-2.5">
              <div className="flex items-center gap-1.5 font-semibold text-accent">
                <Smartphone className="h-4 w-4" /> Android / Mobile App Shortcut
              </div>
              {isInstalled ? (
                <p className="text-muted">
                  Already running as an installed app on this device!
                </p>
              ) : canInstall ? (
                <>
                  <p className="text-muted">
                    Install TapSync directly to your phone home screen for fullscreen app experience and instant launch.
                  </p>
                  <Button size="sm" variant="primary" onClick={promptInstall}>
                    <Download className="h-3.5 w-3.5" /> Install TapSync App
                  </Button>
                </>
              ) : isIos ? (
                <p className="text-muted">
                  On iPhone/iPad Safari: tap the <strong>Share</strong> icon and choose <strong>Add to Home Screen</strong>.
                </p>
              ) : (
                <p className="text-muted">
                  On Android Chrome: open browser menu (⋮) and tap <strong>Add to Home screen</strong> or <strong>Install app</strong> to use TapSync fullscreen like a native app.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-muted">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" /> Security Active
              </div>
              <p className="mt-1 leading-relaxed">
                Row Level Security (RLS) is enabled across every table. Rotate your Supabase <code className="font-mono">service_role</code> key before final production launch.
              </p>
            </div>
          </Card>

          {/* Danger Zone: Reset Test Data / Clear Database */}
          <Card className="p-6 lg:col-span-12 border-rose-500/30 bg-rose-500/[0.03] space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" /> Clear Test Data &amp; Database Reset
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Clean up test scans, test products, or wipe business records before going live. Your <strong>admin login, settings, and QR presets</strong> are always preserved safely.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-4">
                <div>
                  <div className="text-xs font-semibold text-foreground">Reset All Scans &amp; Taps</div>
                  <p className="mt-1 text-[11px] text-muted">
                    Sets every product&apos;s QR scan &amp; NFC tap counter back to 0 and clears analytics logs. Keeps all products &amp; links intact.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  loading={clearingScope === "scans_only"}
                  onClick={() =>
                    handleClearDatabase(
                      "scans_only",
                      "Reset ALL QR scan & NFC tap counters back to 0?"
                    )
                  }
                >
                  Reset Counters (0/0)
                </Button>
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-surface p-4">
                <div>
                  <div className="text-xs font-semibold text-foreground">Clear Products &amp; Batches</div>
                  <p className="mt-1 text-[11px] text-muted">
                    Deletes all products, batches, scan logs, and URL history. Keeps customers, print templates &amp; settings.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-amber-500/40 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
                  loading={clearingScope === "products_and_batches"}
                  onClick={() =>
                    handleClearDatabase(
                      "products_and_batches",
                      "Delete ALL products, batches, and scan history?"
                    )
                  }
                >
                  Clear Products &amp; Batches
                </Button>
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-xl border border-rose-500/30 bg-surface p-4">
                <div>
                  <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Full Business Data Clear
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Deletes all products, batches, customers, scan logs, and print templates. Admin login &amp; presets stay safe.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  loading={clearingScope === "full_business"}
                  onClick={() =>
                    handleClearDatabase(
                      "full_business",
                      "Wipe ALL products, batches, customers, logs & print templates?"
                    )
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" /> Wipe Database
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function MiniColor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent font-mono text-[11px] text-foreground focus:outline-none"
        />
      </div>
    </div>
  );
}

function DiagRow({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
      <span className="text-foreground/90">{label}</span>
      {ok ? (
        <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" /> OK
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 font-medium text-rose-500">
          <AlertTriangle className="h-3.5 w-3.5" /> Issue
        </span>
      )}
    </div>
  );
}

function StatMini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-surface-muted/50 p-2">
      <div className="text-[10px] text-muted">{label}</div>
      <div className="font-mono text-sm font-semibold text-foreground">{value}</div>
    </div>
  );
}
