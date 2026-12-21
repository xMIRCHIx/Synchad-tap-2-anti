"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Save, Globe, Trash2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import {
  deleteQrPresetAction,
  updateWorkspaceSettingsAction,
} from "@/lib/actions";
import { PRODUCT_TYPES } from "@/lib/constants";
import type { ProductType, QrPreset, WorkspaceSettings } from "@/types/database";

export function SettingsClient({
  settings,
  presets: initialPresets,
  baseUrl,
}: {
  settings: WorkspaceSettings;
  presets: QrPreset[];
  baseUrl: string;
}) {
  const router = useRouter();
  const [brandName, setBrandName] = React.useState(settings.brand_name);
  const [prefix, setPrefix] = React.useState(settings.product_prefix);
  const [currencyCode, setCurrencyCode] = React.useState(settings.currency_code);
  const [currencySymbol, setCurrencySymbol] = React.useState(settings.currency_symbol);
  const [defaultPrices, setDefaultPrices] = React.useState<
    Record<ProductType, { selling: number; cost: number }>
  >(settings.default_prices);
  const [presets, setPresets] = React.useState<QrPreset[]>(initialPresets);
  const [saving, setSaving] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateWorkspaceSettingsAction({
      brand_name: brandName,
      product_prefix: prefix,
      currency_code: currencyCode,
      currency_symbol: currencySymbol,
      default_prices: defaultPrices,
    });
    setSaving(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Workspace settings saved");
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Configure workspace branding, default pricing, ID prefixes, and redirect environment.
        </p>
      </div>

      {/* Environment URL card */}
      <Card className="p-5 border-accent/25 bg-accent-soft/40">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">
                Active Base Redirect URL (from Environment)
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Zero domains are hardcoded. When deploying live, simply update{" "}
                <code className="font-mono text-foreground">NEXT_PUBLIC_APP_URL</code> and{" "}
                <code className="font-mono text-foreground">REDIRECT_BASE_URL</code> in your environment.
              </p>
            </div>
          </div>
          <code className="rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-xs font-semibold text-foreground">
            {baseUrl}
          </code>
        </div>
      </Card>

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7 space-y-5">
          <h2 className="text-sm font-semibold text-foreground">General Workspace</h2>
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

          <div className="border-t border-border pt-5">
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              Default Selling &amp; Cost Prices
            </h3>
            <div className="space-y-2.5">
              {PRODUCT_TYPES.map((t) => {
                const entry = defaultPrices?.[t.value] ?? { selling: 499, cost: 120 };
                return (
                  <div
                    key={t.value}
                    className="grid grid-cols-1 gap-2 rounded-xl bg-surface-muted/40 p-3 sm:grid-cols-3 sm:items-center"
                  >
                    <div className="text-xs font-medium text-foreground">{t.label}</div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-muted w-12">Sell</span>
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
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-muted w-12">Cost</span>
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
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" variant="primary" loading={saving}>
              <Save className="h-4 w-4" /> Save Settings
            </Button>
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card className="p-6 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Saved QR Presets</h2>
            {presets.length === 0 ? (
              <p className="text-xs text-muted">
                Save custom presets from any product&apos;s QR Studio tab.
              </p>
            ) : (
              <div className="space-y-2">
                {presets.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-4 w-4 rounded-full border border-black/10"
                        style={{
                          backgroundColor: p.config.useGradient
                            ? p.config.gradientColor2
                            : p.config.dotsColor,
                        }}
                      />
                      <span className="font-medium text-foreground">{p.name}</span>
                    </div>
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
          </Card>

          <Card className="p-6 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-emerald-500" /> Security Reminder
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Your Supabase <code className="font-mono">service_role</code> key is isolated strictly to server-side modules (<code className="font-mono">server-only</code>). Every database table enforces Row Level Security (RLS) so only verified admin accounts can access business data. Rotate your service key before production launch.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}
