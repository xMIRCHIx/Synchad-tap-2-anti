"use client";

import * as React from "react";
import {
  Download,
  Save,
  Upload,
  Trash2,
  BookmarkPlus,
  RotateCcw,
  Layers,
} from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { toast } from "sonner";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
  Switch,
} from "@/components/ui/primitives";
import { BUILT_IN_QR_DESIGNS, DEFAULT_QR_CONFIG } from "@/lib/constants";
import {
  applyQrConfigToBatchAction,
  saveQrPresetAction,
  updateProductQrConfigAction,
} from "@/lib/actions";
import type {
  QrConfig,
  QrCornerDotType,
  QrCornerSquareType,
  QrDotType,
  QrErrorCorrection,
  QrPreset,
} from "@/types/database";

const DOT_STYLES: { value: QrDotType; label: string }[] = [
  { value: "rounded", label: "Rounded" },
  { value: "dots", label: "Dots" },
  { value: "classy", label: "Classy" },
  { value: "classy-rounded", label: "Classy Rounded" },
  { value: "extra-rounded", label: "Extra Rounded" },
  { value: "square", label: "Square" },
];

const CORNER_SQUARE_STYLES: { value: QrCornerSquareType; label: string }[] = [
  { value: "extra-rounded", label: "Rounded" },
  { value: "dot", label: "Circle" },
  { value: "square", label: "Square" },
];

const CORNER_DOT_STYLES: { value: QrCornerDotType; label: string }[] = [
  { value: "dot", label: "Dot" },
  { value: "square", label: "Square" },
];

export function buildQrStylingOptions(data: string, cfg: QrConfig, size = 300) {
  const dotsColorOpts = cfg.useGradient
    ? {
        gradient: {
          type: cfg.gradientType,
          rotation: (cfg.gradientRotation * Math.PI) / 180,
          colorStops: [
            { offset: 0, color: cfg.gradientColor1 },
            { offset: 1, color: cfg.gradientColor2 },
          ],
        },
      }
    : { color: cfg.dotsColor };

  return {
    width: size,
    height: size,
    type: "canvas" as const,
    data,
    margin: cfg.margin,
    qrOptions: {
      errorCorrectionLevel: cfg.errorCorrectionLevel,
    },
    image: cfg.logoUrl || undefined,
    imageOptions: {
      crossOrigin: "anonymous",
      margin: cfg.logoMargin,
      imageSize: cfg.logoSize,
      hideBackgroundDots: true,
    },
    dotsOptions: {
      type: cfg.dotsType,
      ...dotsColorOpts,
    },
    backgroundOptions: {
      color: cfg.backgroundColor,
    },
    cornersSquareOptions: {
      type: cfg.cornersSquareType,
      color: cfg.cornersSquareColor,
    },
    cornersDotOptions: {
      type: cfg.cornersDotType,
      color: cfg.cornersDotColor,
    },
  };
}

export function QrStudio({
  productId,
  productCode,
  qrLink,
  initialConfig,
  presets,
  batchId,
  batchName,
}: {
  productId: string;
  productCode: string;
  qrLink: string;
  initialConfig: QrConfig;
  presets: QrPreset[];
  batchId?: string | null;
  batchName?: string | null;
}) {
  const [config, setConfig] = React.useState<QrConfig>({
    ...DEFAULT_QR_CONFIG,
    ...initialConfig,
  });
  const [saving, setSaving] = React.useState(false);
  const [syncingBatch, setSyncingBatch] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [exporting, setExporting] = React.useState<"png" | "svg" | "pdf" | null>(null);
  const [presetName, setPresetName] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const qrRef = React.useRef<any>(null);

  React.useEffect(() => {
    let active = true;
    (async () => {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      if (!active || !containerRef.current) return;
      if (!qrRef.current) {
        qrRef.current = new QRCodeStyling(buildQrStylingOptions(qrLink, config, 290));
        containerRef.current.innerHTML = "";
        qrRef.current.append(containerRef.current);
      } else {
        qrRef.current.update(buildQrStylingOptions(qrLink, config, 290));
      }
    })();
    return () => {
      active = false;
    };
  }, [qrLink, config]);

  function update<K extends keyof QrConfig>(key: K, value: QrConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo must be smaller than 5MB");
      return;
    }
    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.name.split(".").pop() || "png";
      const path = `${productId}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("qr-logos")
        .upload(path, file, { upsert: true });

      if (error) {
        toast.error(`Upload failed: ${error.message}`);
        return;
      }

      const { data: pub } = supabase.storage.from("qr-logos").getPublicUrl(path);
      update("logoUrl", pub.publicUrl);
      toast.success("Logo uploaded — don't forget to save QR style");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    const res = await updateProductQrConfigAction(productId, config);
    setSaving(false);
    if (res.error) toast.error(res.error);
    else toast.success("QR style saved to product");
  }

  async function handleSavePreset() {
    if (!presetName.trim()) {
      toast.error("Enter a preset name");
      return;
    }
    const res = await saveQrPresetAction(presetName.trim(), config);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Saved preset "${presetName.trim()}"`);
      setPresetName("");
    }
  }

  async function handleDownload(format: "png" | "svg" | "pdf") {
    setExporting(format);
    try {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      const hiResSize = format === "svg" ? 1000 : 1600;
      const instance = new QRCodeStyling({
        ...buildQrStylingOptions(qrLink, config, hiResSize),
        type: format === "svg" ? "svg" : "canvas",
      });

      if (format === "png" || format === "svg") {
        await instance.download({
          name: `${productCode}-qr`,
          extension: format,
        });
        toast.success(`Downloaded ${productCode}-qr.${format}`);
        return;
      }

      // High-res PDF export
      const raw = await instance.getRawData("png");
      if (!raw) throw new Error("Could not generate QR image");
      const bytes = raw instanceof Blob ? new Uint8Array(await raw.arrayBuffer()) : new Uint8Array(raw);
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([360, 400]); // 5 x 5.55 inch vector sheet
      const pngImage = await pdfDoc.embedPng(bytes);
      page.drawImage(pngImage, { x: 30, y: 70, width: 300, height: 300 });
      page.drawText(`${productCode}  ·  ${qrLink}`, {
        x: 30,
        y: 38,
        size: 9,
      });
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${productCode}-qr.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${productCode}-qr.pdf`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Live Preview + Exports */}
      <Card className="flex flex-col items-center justify-between p-6 lg:col-span-5">
        <div className="w-full text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted">
            Live QR Preview
          </div>
          <div className="mt-1 truncate font-mono text-[11px] text-muted">{qrLink}</div>
        </div>

        <div className="my-6 flex items-center justify-center rounded-2xl border border-border bg-surface-muted/40 p-5 shadow-inner">
          <div
            ref={containerRef}
            className="flex h-[290px] w-[290px] items-center justify-center overflow-hidden rounded-xl"
            style={{ backgroundColor: config.backgroundColor }}
          />
        </div>

        <div className="w-full space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={exporting === "png"}
              onClick={() => handleDownload("png")}
            >
              <Download className="h-3.5 w-3.5" /> PNG
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={exporting === "svg"}
              onClick={() => handleDownload("svg")}
            >
              <Download className="h-3.5 w-3.5" /> SVG
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={exporting === "pdf"}
              onClick={() => handleDownload("pdf")}
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </Button>
          </div>
          <div className="flex gap-2">
            <Button
              variant="primary"
              className="flex-1"
              loading={saving}
              onClick={handleSave}
            >
              <Save className="h-4 w-4" /> Save Style to Product
            </Button>
            <Button
              variant="outline"
              title="Reset to default"
              onClick={() => setConfig(DEFAULT_QR_CONFIG)}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
          {batchId && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              loading={syncingBatch}
              onClick={async () => {
                if (
                  !window.confirm(
                    `Apply this QR style to every product in "${batchName || "this batch"}"?`
                  )
                ) {
                  return;
                }
                setSyncingBatch(true);
                const res = await applyQrConfigToBatchAction(batchId, config);
                setSyncingBatch(false);
                if (res.error) toast.error(res.error);
                else
                  toast.success(
                    `Applied QR style to ${res.count || "all"} product(s) in batch`
                  );
              }}
            >
              <Layers className="h-3.5 w-3.5 text-accent" /> Apply Style to Entire Batch
            </Button>
          )}
        </div>
      </Card>

      {/* Customization Controls */}
      <Card className="p-6 lg:col-span-7 space-y-6">
        {/* Ready-made QR Design Gallery */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <Label className="mb-0">Ready-made QR Designs ({BUILT_IN_QR_DESIGNS.length})</Label>
            <span className="text-[11px] text-muted">Click any style — keeps your uploaded logo</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {BUILT_IN_QR_DESIGNS.map((design) => {
              const fg = design.config.useGradient
                ? `linear-gradient(135deg, ${design.config.gradientColor1}, ${design.config.gradientColor2})`
                : design.config.dotsColor;
              const isDarkBg =
                design.config.backgroundColor.toLowerCase() === "#0b0d10" ||
                design.config.backgroundColor.toLowerCase() === "#0f172a";
              return (
                <button
                  key={design.id}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...design.config,
                      logoUrl: prev.logoUrl,
                    }))
                  }
                  className="group flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface p-2 text-left transition-all hover:border-accent hover:shadow-sm active:scale-[0.97]"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      isDarkBg ? "border-white/15" : "border-black/10"
                    }`}
                    style={{ backgroundColor: design.config.backgroundColor }}
                  >
                    <div
                      className={`h-5 w-5 grid grid-cols-2 gap-0.5 p-0.5 ${
                        design.config.dotsType === "dots" ? "rounded-full" : "rounded-[3px]"
                      }`}
                    >
                      <span
                        className={design.config.cornersSquareType === "dot" ? "rounded-full" : "rounded-[1px]"}
                        style={{ backgroundColor: design.config.cornersSquareColor }}
                      />
                      <span
                        className={design.config.dotsType === "dots" ? "rounded-full" : "rounded-[1px]"}
                        style={{ background: fg }}
                      />
                      <span
                        className={design.config.dotsType === "dots" ? "rounded-full" : "rounded-[1px]"}
                        style={{ background: fg }}
                      />
                      <span
                        className="rounded-full"
                        style={{ backgroundColor: design.config.cornersDotColor }}
                      />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-semibold text-foreground group-hover:text-accent">
                      {design.name}
                    </div>
                    <div className="truncate text-[10px] text-muted">{design.tag}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Saved Presets */}
        {presets.length > 0 && (
          <div>
            <Label>Your saved presets</Label>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...DEFAULT_QR_CONFIG,
                      ...preset.config,
                      logoUrl: preset.config.logoUrl ?? prev.logoUrl,
                    }))
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-muted/50 px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-accent"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/10"
                    style={{
                      backgroundColor: preset.config.useGradient
                        ? preset.config.gradientColor2
                        : preset.config.dotsColor,
                    }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Shape */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label>Dot pattern</Label>
            <Select
              value={config.dotsType}
              onChange={(e) => update("dotsType", e.target.value as QrDotType)}
            >
              {DOT_STYLES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Corner frame</Label>
            <Select
              value={config.cornersSquareType}
              onChange={(e) =>
                update("cornersSquareType", e.target.value as QrCornerSquareType)
              }
            >
              {CORNER_SQUARE_STYLES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Corner dot</Label>
            <Select
              value={config.cornersDotType}
              onChange={(e) =>
                update("cornersDotType", e.target.value as QrCornerDotType)
              }
            >
              {CORNER_DOT_STYLES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Colors */}
        <div className="rounded-xl border border-border bg-surface-muted/30 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Colors &amp; Gradient</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">Use gradient</span>
              <Switch
                checked={config.useGradient}
                onCheckedChange={(v) => update("useGradient", v)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {!config.useGradient ? (
              <ColorField
                label="Dots"
                value={config.dotsColor}
                onChange={(v) => update("dotsColor", v)}
              />
            ) : (
              <>
                <ColorField
                  label="Gradient 1"
                  value={config.gradientColor1}
                  onChange={(v) => update("gradientColor1", v)}
                />
                <ColorField
                  label="Gradient 2"
                  value={config.gradientColor2}
                  onChange={(v) => update("gradientColor2", v)}
                />
              </>
            )}
            <ColorField
              label="Background"
              value={config.backgroundColor}
              onChange={(v) => update("backgroundColor", v)}
            />
            <ColorField
              label="Corner Frame"
              value={config.cornersSquareColor}
              onChange={(v) => update("cornersSquareColor", v)}
            />
            <ColorField
              label="Corner Dot"
              value={config.cornersDotColor}
              onChange={(v) => update("cornersDotColor", v)}
            />
          </div>

          {config.useGradient && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Gradient type</Label>
                <Select
                  value={config.gradientType}
                  onChange={(e) =>
                    update("gradientType", e.target.value as "linear" | "radial")
                  }
                >
                  <option value="linear">Linear</option>
                  <option value="radial">Radial</option>
                </Select>
              </div>
              <div>
                <Label>Angle ({config.gradientRotation}°)</Label>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={config.gradientRotation}
                  onChange={(e) => update("gradientRotation", Number(e.target.value))}
                  className="mt-2 w-full accent-accent"
                />
              </div>
            </div>
          )}
        </div>

        {/* Center Logo */}
        <div className="rounded-xl border border-border bg-surface-muted/30 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-foreground">Center Logo</div>
              <div className="text-[11px] text-muted">
                PNG, JPG, WebP, or SVG. Keep error correction on H for logo QRs.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload Logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {config.logoUrl && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => update("logoUrl", null)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label>Logo size ({Math.round(config.logoSize * 100)}%)</Label>
              <input
                type="range"
                min={0.12}
                max={0.4}
                step={0.02}
                value={config.logoSize}
                onChange={(e) => update("logoSize", Number(e.target.value))}
                className="mt-1 w-full accent-accent"
              />
            </div>
            <div>
              <Label>Quiet zone ({config.margin}px)</Label>
              <input
                type="range"
                min={0}
                max={40}
                value={config.margin}
                onChange={(e) => update("margin", Number(e.target.value))}
                className="mt-1 w-full accent-accent"
              />
            </div>
            <div>
              <Label>Error correction</Label>
              <Select
                value={config.errorCorrectionLevel}
                onChange={(e) =>
                  update("errorCorrectionLevel", e.target.value as QrErrorCorrection)
                }
              >
                <option value="L">L — Low (7%)</option>
                <option value="M">M — Medium (15%)</option>
                <option value="Q">Q — Quartile (25%)</option>
                <option value="H">H — High (30% · Best with logo)</option>
              </Select>
            </div>
          </div>
        </div>

        {/* Save as reusable preset */}
        <div className="flex flex-wrap items-end gap-2 border-t border-border pt-4">
          <div className="flex-1 min-w-[180px]">
            <Label htmlFor="preset-name">Save current design as preset</Label>
            <Input
              id="preset-name"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="e.g., Cafe Matte Black"
            />
          </div>
          <Button variant="outline" onClick={handleSavePreset}>
            <BookmarkPlus className="h-4 w-4" /> Save Preset
          </Button>
        </div>
      </Card>
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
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
