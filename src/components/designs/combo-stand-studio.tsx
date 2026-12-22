"use client";

import * as React from "react";
import { Download, FileText, ImagePlus, Printer, Trash2 } from "lucide-react";
import { PDFDocument, rgb } from "pdf-lib";
import { toast } from "sonner";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import {
  COMBO_DESIGNS,
  COMBO_PRINT_SIZES,
  type ComboDesign,
  type ComboSlotKey,
} from "@/lib/stand-designs";
import type { StandProductItem } from "@/components/designs/stand-designs-client";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";
import { buildQrStylingOptions } from "@/lib/qr-export";
import { buildQrLink, cn } from "@/lib/utils";
import type { QrConfig } from "@/types/database";

const PT_PER_MM = 72 / 25.4;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, format: "png" | "jpeg"): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Export failed"))),
      format === "jpeg" ? "image/jpeg" : "image/png",
      format === "jpeg" ? 0.98 : 1.0
    );
  });
}

interface SlotState {
  productId: string;
  customUrl: string;
  uploadedQrUrl: string | null;
}

export function ComboStandStudio({
  products,
  baseUrl,
}: {
  products: StandProductItem[];
  baseUrl: string;
}) {
  const design: ComboDesign = COMBO_DESIGNS[0];
  const [sizeId, setSizeId] = React.useState<string>("8in");
  const [colorMode, setColorMode] = React.useState<"match" | "black">("match");
  const [qrPaddingPct, setQrPaddingPct] = React.useState<number>(6);
  const [shopLabel, setShopLabel] = React.useState<string>("");
  const [logoDataUrl, setLogoDataUrl] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState<string | null>(null);

  const [slotsState, setSlotsState] = React.useState<Record<ComboSlotKey, SlotState>>({
    google: { productId: "", customUrl: "", uploadedQrUrl: null },
    instagram: { productId: "", customUrl: "", uploadedQrUrl: null },
    whatsapp: { productId: "", customUrl: "", uploadedQrUrl: null },
    upi: { productId: "", customUrl: "", uploadedQrUrl: null },
  });

  const [previewQrUrls, setPreviewQrUrls] = React.useState<Partial<Record<ComboSlotKey, string>>>({});

  const printSize =
    COMBO_PRINT_SIZES.find((s) => s.id === sizeId) ?? COMBO_PRINT_SIZES[2];

  const getSlotValue = React.useCallback(
    (key: ComboSlotKey): string => {
      const s = slotsState[key];
      if (s.productId) {
        const prod = products.find((p) => p.id === s.productId);
        if (prod) return buildQrLink(prod.qr_short_code, baseUrl);
      }
      const trimmed = s.customUrl.trim();
      if (!trimmed) return "";
      if (key === "upi" && !trimmed.startsWith("upi://") && trimmed.includes("@")) {
        return `upi://pay?pa=${encodeURIComponent(trimmed)}&pn=${encodeURIComponent(shopLabel.trim() || "Merchant")}`;
      }
      return trimmed;
    },
    [slotsState, products, baseUrl, shopLabel]
  );

  // Live preview QRs for all 4 slots
  React.useEffect(() => {
    let active = true;
    (async () => {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      const next: Partial<Record<ComboSlotKey, string>> = {};
      for (const slot of design.slots) {
        const s = slotsState[slot.key];
        if (s.uploadedQrUrl) {
          next[slot.key] = s.uploadedQrUrl;
          continue;
        }
        const val = getSlotValue(slot.key);
        if (!val) continue;
        const ink = colorMode === "match" ? slot.inkColor : "#000000";
        const cfg: QrConfig = {
          ...DEFAULT_QR_CONFIG,
          dotsColor: ink,
          dotsType: "rounded",
          backgroundColor: "#ffffff",
          cornersSquareColor: ink,
          cornersSquareType: "extra-rounded",
          cornersDotColor: ink,
          cornersDotType: "dot",
          margin: 0,
          errorCorrectionLevel: "H",
          useGradient: false,
          logoUrl: null,
        };
        const inst = new QRCodeStyling(buildQrStylingOptions(val, cfg, 360));
        const raw = await inst.getRawData("png");
        if (!active || !raw) continue;
        const blob = raw instanceof Blob ? raw : new Blob([new Uint8Array(raw)], { type: "image/png" });
        next[slot.key] = URL.createObjectURL(blob);
      }
      if (!active) {
        Object.entries(next).forEach(([k, u]) => {
          if (u && u !== slotsState[k as ComboSlotKey].uploadedQrUrl) URL.revokeObjectURL(u);
        });
        return;
      }
      setPreviewQrUrls((prev) => {
        Object.entries(prev).forEach(([k, u]) => {
          if (u && u !== slotsState[k as ComboSlotKey].uploadedQrUrl) URL.revokeObjectURL(u);
        });
        return next;
      });
    })().catch(() => {});
    return () => {
      active = false;
    };
  }, [design.slots, slotsState, getSlotValue, colorMode]);

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setLogoDataUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  function handleSlotQrUpload(key: ComboSlotKey, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSlotsState((prev) => ({
        ...prev,
        [key]: { ...prev[key], uploadedQrUrl: String(reader.result || ""), productId: "", customUrl: "" },
      }));
    };
    reader.readAsDataURL(file);
  }

  async function renderComboCanvas(outW: number, outH: number): Promise<HTMLCanvasElement> {
    const QRCodeStyling = (await import("qr-code-styling")).default;
    const bg = await loadImage(design.imagePath);

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bg, 0, 0, outW, outH);

    // Draw all 4 QR slots (covers placeholder text with crisp pure-white rounded card)
    for (const slot of design.slots) {
      const s = slotsState[slot.key];
      const val = getSlotValue(slot.key);
      if (!s.uploadedQrUrl && !val) continue;

      const bx = slot.box.x * outW;
      const by = slot.box.y * outH;
      const bw = slot.box.width * outW;
      const bh = slot.box.height * outH;

      // Pure white fill covering template placeholder text + corner brackets
      ctx.save();
      ctx.fillStyle = "#ffffff";
      const rad = Math.round(Math.min(bw, bh) * 0.045);
      ctx.beginPath();
      ctx.roundRect(bx + 2, by + 2, bw - 4, bh - 4, rad);
      ctx.fill();
      ctx.restore();

      const pad = Math.round(Math.min(bw, bh) * (qrPaddingPct / 100));
      const innerSide = Math.round(Math.min(bw, bh) - pad * 2);
      const dx = Math.round(bx + (bw - innerSide) / 2);
      const dy = Math.round(by + (bh - innerSide) / 2);

      if (s.uploadedQrUrl) {
        const upImg = await loadImage(s.uploadedQrUrl);
        // Preserve aspect ratio inside square white frame
        const r = upImg.width / upImg.height;
        const dw = r >= 1 ? innerSide : innerSide * r;
        const dh = r >= 1 ? innerSide / r : innerSide;
        ctx.drawImage(upImg, dx + (innerSide - dw) / 2, dy + (innerSide - dh) / 2, dw, dh);
      } else {
        const ink = colorMode === "match" ? slot.inkColor : "#000000";
        const cfg: QrConfig = {
          ...DEFAULT_QR_CONFIG,
          dotsColor: ink,
          dotsType: "rounded",
          backgroundColor: "#ffffff",
          cornersSquareColor: ink,
          cornersSquareType: "extra-rounded",
          cornersDotColor: ink,
          cornersDotType: "dot",
          margin: 0,
          errorCorrectionLevel: "H",
          useGradient: false,
          logoUrl: null,
        };
        const qrPx = Math.max(600, Math.round(innerSide * 1.4));
        const inst = new QRCodeStyling(buildQrStylingOptions(val, cfg, qrPx));
        const raw = await inst.getRawData("png");
        if (!raw) continue;
        const blob = raw instanceof Blob ? raw : new Blob([new Uint8Array(raw)], { type: "image/png" });
        const objUrl = URL.createObjectURL(blob);
        try {
          const qrImg = await loadImage(objUrl);
          ctx.drawImage(qrImg, dx, dy, innerSide, innerSide);
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }
    }

    // Center YOUR LOGO circle (replaces placeholder text when logo or shop name is set)
    if (logoDataUrl || shopLabel.trim()) {
      const cx = design.logoCircle.cx * outW;
      const cy = design.logoCircle.cy * outH;
      const r = design.logoCircle.rPxRatio * outW - Math.max(2, outW * 0.002);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#fffdf6";
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      if (logoDataUrl) {
        const lImg = await loadImage(logoDataUrl);
        const lr = lImg.width / lImg.height;
        const maxD = r * 1.72;
        const dw = lr >= 1 ? maxD : maxD * lr;
        const dh = lr >= 1 ? maxD / lr : maxD;
        ctx.drawImage(lImg, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        const text = shopLabel.trim();
        ctx.fillStyle = "#0f2744";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const fSize = Math.max(18, Math.round(r * (text.length > 10 ? 0.24 : 0.3)));
        ctx.font = `700 ${fSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillText(text, cx, cy, r * 1.65);
      }
      ctx.restore();
    }

    return canvas;
  }

  async function handleExportImage(format: "png" | "jpeg") {
    setExporting(format);
    try {
      const canvas = await renderComboCanvas(printSize.widthPx, printSize.heightPx);
      const blob = await canvasToBlob(canvas, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const slug = (shopLabel.trim() || "4in1-stand").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      a.download = `${slug}-${printSize.id}.${format === "jpeg" ? "jpg" : "png"}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${format.toUpperCase()} (${printSize.widthPx}×${printSize.heightPx}px)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(null);
    }
  }

  async function handleExportPdf() {
    setExporting("pdf");
    try {
      const canvas = await renderComboCanvas(printSize.widthPx, printSize.heightPx);
      const blob = await canvasToBlob(canvas, "png");
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const pdfDoc = await PDFDocument.create();
      const img = await pdfDoc.embedPng(bytes);
      const pageW = printSize.widthIn * 72;
      const pageH = printSize.heightIn * 72;
      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
      const pdfBytes = await pdfDoc.save();
      const url = URL.createObjectURL(new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `4in1-combo-${printSize.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${printSize.widthIn}×${printSize.heightIn}in PDF (lossless 300 DPI)!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExporting(null);
    }
  }

  /** Prints 2 wide landscape stands (180×123.75mm each) cleanly onto 1 A4 portrait sheet with 4mm gap */
  async function handleExportA4TwoUpPdf() {
    setExporting("a4-2up");
    try {
      // A4 portrait: 210 × 297 mm; stand scaled proportionally to 190 × 130.6 mm (2 stands = 261.2 + 4mm gap = 265.2mm!)
      const canvas = await renderComboCanvas(2400, 1650);
      const blob = await canvasToBlob(canvas, "png");
      const bytes = new Uint8Array(await blob.arrayBuffer());

      const pdfDoc = await PDFDocument.create();
      const img = await pdfDoc.embedPng(bytes);
      const a4W = 210 * PT_PER_MM;
      const a4H = 297 * PT_PER_MM;
      const page = pdfDoc.addPage([a4W, a4H]);

      const standWmm = 190;
      const standHmm = standWmm * (design.heightPx / design.widthPx); // ~130.6mm
      const gapMm = 4;
      const xMm = (210 - standWmm) / 2;
      const totalHmm = standHmm * 2 + gapMm;
      const topOffsetMm = (297 - totalHmm) / 2;

      const wPt = standWmm * PT_PER_MM;
      const hPt = standHmm * PT_PER_MM;
      const xPt = xMm * PT_PER_MM;

      // Top stand
      page.drawImage(img, { x: xPt, y: a4H - (topOffsetMm + standHmm) * PT_PER_MM, width: wPt, height: hPt });
      // Cut hairline in gap
      const cutY = a4H - (topOffsetMm + standHmm + gapMm / 2) * PT_PER_MM;
      page.drawLine({
        start: { x: 4 * PT_PER_MM, y: cutY },
        end: { x: 206 * PT_PER_MM, y: cutY },
        thickness: 0.4,
        color: rgb(0.7, 0.73, 0.78),
        dashArray: [3, 3],
      });
      // Bottom stand
      page.drawImage(img, { x: xPt, y: a4H - (topOffsetMm + standHmm * 2 + gapMm) * PT_PER_MM, width: wPt, height: hPt });

      const pdfBytes = await pdfDoc.save();
      const url = URL.createObjectURL(new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "4in1-combo-A4-2up-sheet.pdf";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Downloaded A4 2-Up Print Sheet PDF (2× stands with cut line)!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "A4 export failed");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* LEFT: 4 QR Slots + Logo + Export Settings */}
      <div className="space-y-4 xl:col-span-5">
        <Card className="p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">{design.name}</h2>
              <p className="text-[11px] text-muted">
                Landscape ratio · `2000×1375` (ideal `8×5.5"` / `9×6.2"` / `12×8.25"`)
              </p>
            </div>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
              4-in-1 Wide
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Print Size (True Ratio)</Label>
              <Select value={sizeId} onChange={(e) => setSizeId(e.target.value)}>
                {COMBO_PRINT_SIZES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>QR Ink Color</Label>
              <Select
                value={colorMode}
                onChange={(e) => setColorMode(e.target.value as "match" | "black")}
              >
                <option value="match">Match Icon Colors</option>
                <option value="black">Pure Black (#000)</option>
              </Select>
            </div>
          </div>

          <div>
            <Label>Inner White Padding ({qrPaddingPct}%)</Label>
            <input
              type="range"
              min={2}
              max={12}
              step={1}
              value={qrPaddingPct}
              onChange={(e) => setQrPaddingPct(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </div>
        </Card>

        {/* 4 Independent QR Slots */}
        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">4 QR Slots</h3>
          {design.slots.map((slot) => {
            const st = slotsState[slot.key];
            return (
              <div
                key={slot.key}
                className="rounded-xl border border-border bg-surface-muted/30 p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: slot.inkColor }}
                    />
                    {slot.label}
                  </span>
                  {slot.key === "upi" && (
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-surface-muted">
                      <ImagePlus className="h-3 w-3" /> Upload QR
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSlotQrUpload(slot.key, e)}
                      />
                    </label>
                  )}
                </div>

                {st.uploadedQrUrl ? (
                  <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs">
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      Uploaded custom QR image
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSlotsState((prev) => ({
                          ...prev,
                          [slot.key]: { ...prev[slot.key], uploadedQrUrl: null },
                        }))
                      }
                      className="cursor-pointer text-muted hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Select
                      value={st.productId}
                      onChange={(e) =>
                        setSlotsState((prev) => ({
                          ...prev,
                          [slot.key]: { ...prev[slot.key], productId: e.target.value },
                        }))
                      }
                      className="h-8 text-xs"
                    >
                      <option value="">Custom link / UPI…</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.product_code} · {p.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      value={st.customUrl}
                      disabled={Boolean(st.productId)}
                      onChange={(e) =>
                        setSlotsState((prev) => ({
                          ...prev,
                          [slot.key]: { ...prev[slot.key], customUrl: e.target.value },
                        }))
                      }
                      placeholder={slot.placeholder}
                      className="h-8 text-xs"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </Card>

        {/* Center Logo Circle */}
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Center &ldquo;YOUR LOGO&rdquo; Circle</h3>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted">
              <ImagePlus className="h-3.5 w-3.5" /> Upload Logo
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={shopLabel}
              onChange={(e) => setShopLabel(e.target.value)}
              placeholder="Or type short shop name (if no logo)"
              className="h-9 text-xs"
            />
            {logoDataUrl && (
              <Button variant="outline" size="icon" onClick={() => setLogoDataUrl(null)} title="Remove logo">
                <Trash2 className="h-4 w-4 text-rose-500" />
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* RIGHT: Live Landscape Preview & Export Buttons */}
      <div className="space-y-4 xl:col-span-7">
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono text-muted">
              {printSize.widthIn} × {printSize.heightIn} in · {printSize.widthPx} × {printSize.heightPx} px
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" loading={exporting === "jpeg"} onClick={() => handleExportImage("jpeg")}>
                <Download className="h-3.5 w-3.5" /> JPEG (98%)
              </Button>
              <Button variant="outline" size="sm" loading={exporting === "png"} onClick={() => handleExportImage("png")}>
                <Download className="h-3.5 w-3.5" /> PNG
              </Button>
              <Button variant="outline" size="sm" loading={exporting === "a4-2up"} onClick={handleExportA4TwoUpPdf}>
                <Printer className="h-3.5 w-3.5" /> A4 2-Up PDF
              </Button>
              <Button variant="primary" size="sm" loading={exporting === "pdf"} onClick={handleExportPdf}>
                <FileText className="h-3.5 w-3.5" /> PDF ({printSize.widthIn}×{printSize.heightIn}&quot;)
              </Button>
            </div>
          </div>

          {/* True Aspect Landscape Preview */}
          <div
            className="relative w-full overflow-hidden rounded-xl border border-border bg-white shadow-lg"
            style={{ aspectRatio: `${design.widthPx} / ${design.heightPx}` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={design.imagePath} alt={design.name} className="h-full w-full object-contain" />

            {/* Live QR overlays for all 4 slots */}
            {design.slots.map((slot) => {
              const qrSrc = previewQrUrls[slot.key];
              if (!qrSrc) return null;
              const padPct = qrPaddingPct;
              return (
                <div
                  key={slot.key}
                  className="pointer-events-none absolute flex items-center justify-center rounded-[5%] bg-white"
                  style={{
                    left: `${slot.box.x * 100}%`,
                    top: `${slot.box.y * 100}%`,
                    width: `${slot.box.width * 100}%`,
                    height: `${slot.box.height * 100}%`,
                    padding: `${padPct * 0.25}%`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrSrc} alt={slot.label} className="h-[88%] w-[88%] object-contain" />
                </div>
              );
            })}

            {/* Center Circle Logo / Text Overlay */}
            {(logoDataUrl || shopLabel.trim()) && (
              <div
                className="pointer-events-none absolute flex items-center justify-center overflow-hidden rounded-full bg-[#fffdf6]"
                style={{
                  left: `${(design.logoCircle.cx - design.logoCircle.rPxRatio + 0.002) * 100}%`,
                  top: `${(design.logoCircle.cy - (design.logoCircle.rPxRatio * design.widthPx) / design.heightPx + 0.003) * 100}%`,
                  width: `${(design.logoCircle.rPxRatio * 2 - 0.004) * 100}%`,
                  height: `${((design.logoCircle.rPxRatio * 2 * design.widthPx) / design.heightPx - 0.006) * 100}%`,
                }}
              >
                {logoDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={logoDataUrl} alt="Shop logo" className="h-[86%] w-[86%] object-contain" />
                ) : (
                  <span
                    className={cn(
                      "px-1 text-center font-bold leading-tight text-[#0f2744]",
                      shopLabel.trim().length > 10 ? "text-[10px] sm:text-xs" : "text-xs sm:text-sm"
                    )}
                  >
                    {shopLabel.trim()}
                  </span>
                )}
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-muted">
            Tip: Khali chhoda hua slot template ka placeholder dikhayega. <strong className="text-foreground">A4 2-Up PDF</strong> ek A4 Portrait sheet pe 2 bade stands (190×130.6mm each) cut-line ke saath pack kar deta hai!
          </p>
        </Card>
      </div>
    </div>
  );
}
