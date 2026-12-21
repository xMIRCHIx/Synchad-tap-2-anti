"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileText,
  Palette,
  Printer,
  Search,
  Shuffle,
  Sparkles,
} from "lucide-react";
import JSZip from "jszip";
import { PDFDocument, rgb } from "pdf-lib";
import { toast } from "sonner";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
  Switch,
} from "@/components/ui/primitives";
import {
  STAND_DESIGNS,
  STAND_PRINT_SIZES,
  type StandDesign,
} from "@/lib/stand-designs";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";
import { buildQrStylingOptions } from "@/lib/qr-export";
import { buildQrLink, cn } from "@/lib/utils";
import type {
  Batch,
  Product,
  QrConfig,
  QrCornerDotType,
  QrCornerSquareType,
  QrDotType,
  WorkspaceSettings,
} from "@/types/database";

type ColorMode = "match" | "black" | "custom";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed"))),
      "image/png",
      1.0
    );
  });
}

function buildDesignQrConfig(
  design: StandDesign,
  options: {
    colorMode: ColorMode;
    customColor: string;
    dotsType: QrDotType;
    cornersSquareType: QrCornerSquareType;
    cornersDotType: QrCornerDotType;
    useLogo: boolean;
    logoUrl: string | null;
  }
): QrConfig {
  const ink =
    options.colorMode === "match"
      ? design.matchedQrColor
      : options.colorMode === "black"
        ? "#000000"
        : options.customColor;

  return {
    ...DEFAULT_QR_CONFIG,
    dotsColor: ink,
    dotsType: options.dotsType,
    backgroundColor: "#ffffff",
    cornersSquareColor: ink,
    cornersSquareType: options.cornersSquareType,
    cornersDotColor: ink,
    cornersDotType: options.cornersDotType,
    margin: 0,
    errorCorrectionLevel: "H",
    useGradient: false,
    logoUrl: options.useLogo ? options.logoUrl : null,
    logoSize: 0.24,
    logoMargin: 5,
  };
}

export interface StandProductItem {
  id: string;
  product_code: string;
  name: string;
  product_type: Product["product_type"];
  qr_short_code: string;
  nfc_short_code: string;
  batch_id: string | null;
  qr_config: QrConfig | null;
  customers?: { id: string; name: string; business_name: string | null } | null;
}

export function StandDesignsClient({
  products,
  batches,
  settings,
  baseUrl,
}: {
  products: StandProductItem[];
  batches: Pick<Batch, "id" | "name">[];
  settings: WorkspaceSettings;
  baseUrl: string;
}) {
  const searchParams = useSearchParams();
  const initialBatch = searchParams.get("batch") || "all";
  const initialIdsParam = searchParams.get("ids");

  const [selectedDesignId, setSelectedDesignId] = React.useState<string>(STAND_DESIGNS[0].id);
  const [varietyMix, setVarietyMix] = React.useState(false);

  // QR appearance inside the white box
  const [colorMode, setColorMode] = React.useState<ColorMode>("match");
  const [customColor, setCustomColor] = React.useState("#0f172a");
  const [dotsType, setDotsType] = React.useState<QrDotType>("rounded");
  const [cornersSquareType, setCornersSquareType] =
    React.useState<QrCornerSquareType>("extra-rounded");
  const [cornersDotType, setCornersDotType] = React.useState<QrCornerDotType>("dot");
  const [innerPaddingPct, setInnerPaddingPct] = React.useState(7);
  const [useProductLogo, setUseProductLogo] = React.useState(false);
  const [showCodeTag, setShowCodeTag] = React.useState(false);
  const [printSizeId, setPrintSizeId] = React.useState<string>("5in");
  const [addCropMarks, setAddCropMarks] = React.useState(false);

  // Product / batch filter & selection
  const [batchFilter, setBatchFilter] = React.useState(initialBatch);
  const [search, setSearch] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => {
    if (initialIdsParam) {
      return new Set(initialIdsParam.split(",").filter(Boolean));
    }
    if (initialBatch !== "all") {
      return new Set(products.filter((p) => p.batch_id === initialBatch).map((p) => p.id));
    }
    return new Set(products.slice(0, Math.min(20, products.length)).map((p) => p.id));
  });
  const [previewIndex, setPreviewIndex] = React.useState(0);

  // Live preview QR data URL (rendered cleanly inside white box)
  const [previewQrUrl, setPreviewQrUrl] = React.useState<string>("");

  const [exportState, setExportState] = React.useState<{
    active: boolean;
    label: string;
    current: number;
    total: number;
  }>({ active: false, label: "", current: 0, total: 0 });

  const activeDesign =
    STAND_DESIGNS.find((d) => d.id === selectedDesignId) ?? STAND_DESIGNS[0];
  const printSize =
    STAND_PRINT_SIZES.find((s) => s.id === printSizeId) ?? STAND_PRINT_SIZES[2];

  const visibleProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (batchFilter !== "all" && p.batch_id !== batchFilter) return false;
      if (q) {
        const hay = `${p.product_code} ${p.name} ${p.customers?.business_name || ""} ${p.customers?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, batchFilter, search]);

  const selectedProducts = React.useMemo(
    () => products.filter((p) => selectedIds.has(p.id)),
    [products, selectedIds]
  );

  const previewProduct =
    selectedProducts[previewIndex % Math.max(1, selectedProducts.length)] ??
    visibleProducts[0] ??
    null;

  const previewDesign = varietyMix
    ? STAND_DESIGNS[previewIndex % STAND_DESIGNS.length]
    : activeDesign;

  const previewQrLink = previewProduct
    ? buildQrLink(previewProduct.qr_short_code, baseUrl)
    : `${baseUrl}/q/sample1`;

  // Live styled QR inside the preview white box
  React.useEffect(() => {
    let active = true;
    (async () => {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      const cfg = buildDesignQrConfig(previewDesign, {
        colorMode,
        customColor,
        dotsType,
        cornersSquareType,
        cornersDotType,
        useLogo: useProductLogo,
        logoUrl: previewProduct?.qr_config?.logoUrl ?? settings.default_qr_config?.logoUrl ?? null,
      });
      const instance = new QRCodeStyling(buildQrStylingOptions(previewQrLink, cfg, 600));
      const raw = await instance.getRawData("png");
      if (!active || !raw) return;
      const blob =
        raw instanceof Blob
          ? raw
          : new Blob([new Uint8Array(raw)], { type: "image/png" });
      const url = URL.createObjectURL(blob);
      setPreviewQrUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    })().catch(() => {});
    return () => {
      active = false;
    };
  }, [
    previewDesign,
    previewQrLink,
    colorMode,
    customColor,
    dotsType,
    cornersSquareType,
    cornersDotType,
    useProductLogo,
    previewProduct?.qr_config?.logoUrl,
    settings.default_qr_config?.logoUrl,
  ]);

  // Cache loaded artwork images in memory during bulk export
  const imageCacheRef = React.useRef<Map<string, HTMLImageElement>>(new Map());
  async function getCachedDesignImage(path: string) {
    const existing = imageCacheRef.current.get(path);
    if (existing) return existing;
    const loaded = await loadImage(path);
    imageCacheRef.current.set(path, loaded);
    return loaded;
  }

  async function renderStandCanvas(
    design: StandDesign,
    product: StandProductItem | null,
    outputPx: number
  ): Promise<HTMLCanvasElement> {
    const QRCodeStyling = (await import("qr-code-styling")).default;
    const bgImg = await getCachedDesignImage(design.imagePath);

    const canvas = document.createElement("canvas");
    canvas.width = outputPx;
    canvas.height = outputPx;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bgImg, 0, 0, outputPx, outputPx);

    // Compute exact interior square inside this design's white box
    const box = design.qrBox;
    const bx = box.x * outputPx;
    const by = box.y * outputPx;
    const bw = box.width * outputPx;
    const bh = box.height * outputPx;

    const padRatio = innerPaddingPct / 100;
    const innerSide = Math.round(Math.min(bw, bh) * (1 - padRatio * 2));
    const dx = Math.round(bx + (bw - innerSide) / 2);
    const dy = Math.round(by + (bh - innerSide) / 2);

    // Crisp pure-white base slightly larger than QR to guarantee sharp contrast
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(dx - 2, dy - 2, innerSide + 4, innerSide + 4);

    const qrLink = product
      ? buildQrLink(product.qr_short_code, baseUrl)
      : `${baseUrl}/q/sample1`;
    const cfg = buildDesignQrConfig(design, {
      colorMode,
      customColor,
      dotsType,
      cornersSquareType,
      cornersDotType,
      useLogo: useProductLogo,
      logoUrl: product?.qr_config?.logoUrl ?? settings.default_qr_config?.logoUrl ?? null,
    });

    const qrSizePx = Math.max(700, Math.round(innerSide * 1.4));
    const instance = new QRCodeStyling(buildQrStylingOptions(qrLink, cfg, qrSizePx));
    const raw = await instance.getRawData("png");
    if (!raw) throw new Error("QR generation failed");
    const blob =
      raw instanceof Blob ? raw : new Blob([new Uint8Array(raw)], { type: "image/png" });
    const qrObjUrl = URL.createObjectURL(blob);
    try {
      const qrImg = await loadImage(qrObjUrl);
      ctx.drawImage(qrImg, dx, dy, innerSide, innerSide);
    } finally {
      URL.revokeObjectURL(qrObjUrl);
    }

    // Optional subtle product ID tag below bottom-right corner
    if (showCodeTag && product) {
      const fontSize = Math.max(16, Math.round(outputPx * 0.017));
      ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillStyle = design.matchedQrColor;
      ctx.globalAlpha = 0.55;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(product.product_code, outputPx - Math.round(outputPx * 0.025), outputPx - Math.round(outputPx * 0.018));
      ctx.globalAlpha = 1;
    }

    return canvas;
  }

  async function handleDownloadSinglePng() {
    setExportState({
      active: true,
      label: `Rendering ${previewDesign.name}...`,
      current: 1,
      total: 1,
    });
    try {
      const canvas = await renderStandCanvas(previewDesign, previewProduct, printSize.pixels);
      const blob = await canvasToBlob(canvas);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const code = previewProduct?.product_code || "sample";
      a.download = `${code}-${previewDesign.id}-${printSize.pixels}px.png`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded print-ready PNG (${printSize.pixels}×${printSize.pixels}px)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PNG export failed");
    } finally {
      setExportState({ active: false, label: "", current: 0, total: 0 });
    }
  }

  async function handleDownloadBulkZip() {
    if (selectedProducts.length === 0) {
      toast.error("Select at least one product first");
      return;
    }
    setExportState({
      active: true,
      label: "Preparing bulk stand PNGs...",
      current: 0,
      total: selectedProducts.length,
    });
    try {
      const zip = new JSZip();
      for (let i = 0; i < selectedProducts.length; i++) {
        const p = selectedProducts[i];
        const design = varietyMix
          ? STAND_DESIGNS[i % STAND_DESIGNS.length]
          : activeDesign;
        const canvas = await renderStandCanvas(design, p, printSize.pixels);
        const blob = await canvasToBlob(canvas);
        const safeName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 26);
        zip.file(`${p.product_code}-${design.id}-${safeName}.png`, blob);
        setExportState({
          active: true,
          label: `Rendered ${p.product_code} (${design.name})`,
          current: i + 1,
          total: selectedProducts.length,
        });
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      const tag = varietyMix ? "mix-9designs" : activeDesign.id;
      a.download = `tapsync-stands-${tag}-${selectedProducts.length}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${selectedProducts.length} print-ready stand PNGs (ZIP)!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ZIP export failed");
    } finally {
      setExportState({ active: false, label: "", current: 0, total: 0 });
    }
  }

  async function handleDownloadBulkPdf() {
    if (selectedProducts.length === 0) {
      toast.error("Select at least one product first");
      return;
    }
    setExportState({
      active: true,
      label: "Building multi-page print PDF...",
      current: 0,
      total: selectedProducts.length,
    });
    try {
      const pdfDoc = await PDFDocument.create();
      const bleedPt = addCropMarks ? 18 : 0;
      const artPt = printSize.inches * 72;
      const pagePt = artPt + bleedPt * 2;

      for (let i = 0; i < selectedProducts.length; i++) {
        const p = selectedProducts[i];
        const design = varietyMix
          ? STAND_DESIGNS[i % STAND_DESIGNS.length]
          : activeDesign;
        const canvas = await renderStandCanvas(design, p, printSize.pixels);
        const blob = await canvasToBlob(canvas);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const img = await pdfDoc.embedPng(bytes);
        const page = pdfDoc.addPage([pagePt, pagePt]);
        page.drawImage(img, { x: bleedPt, y: bleedPt, width: artPt, height: artPt });

        if (addCropMarks) {
          const color = rgb(0.25, 0.25, 0.25);
          page.drawLine({ start: { x: 2, y: bleedPt }, end: { x: bleedPt - 3, y: bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: bleedPt, y: 2 }, end: { x: bleedPt, y: bleedPt - 3 }, thickness: 0.5, color });
          page.drawLine({ start: { x: pagePt - bleedPt + 3, y: bleedPt }, end: { x: pagePt - 2, y: bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: pagePt - bleedPt, y: 2 }, end: { x: pagePt - bleedPt, y: bleedPt - 3 }, thickness: 0.5, color });
          page.drawLine({ start: { x: 2, y: pagePt - bleedPt }, end: { x: bleedPt - 3, y: pagePt - bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: bleedPt, y: pagePt - bleedPt + 3 }, end: { x: bleedPt, y: pagePt - 2 }, thickness: 0.5, color });
          page.drawLine({ start: { x: pagePt - bleedPt + 3, y: pagePt - bleedPt }, end: { x: pagePt - 2, y: pagePt - bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: pagePt - bleedPt, y: pagePt - bleedPt + 3 }, end: { x: pagePt - bleedPt, y: pagePt - 2 }, thickness: 0.5, color });
          page.drawText(`${p.product_code} · ${design.name} (${i + 1}/${selectedProducts.length})`, {
            x: bleedPt,
            y: 5,
            size: 6,
            color: rgb(0.45, 0.45, 0.45),
          });
        }

        setExportState({
          active: true,
          label: `Added page ${i + 1}: ${p.product_code}`,
          current: i + 1,
          total: selectedProducts.length,
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tapsync-stands-${varietyMix ? "mix" : activeDesign.id}-${selectedProducts.length}p.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${selectedProducts.length}-page print-ready PDF!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExportState({ active: false, label: "", current: 0, total: 0 });
    }
  }

  function handleBatchChange(nextBatch: string) {
    setBatchFilter(nextBatch);
    setPreviewIndex(0);
    if (nextBatch === "all") {
      setSelectedIds(new Set(products.map((p) => p.id)));
    } else {
      setSelectedIds(
        new Set(products.filter((p) => p.batch_id === nextBatch).map((p) => p.id))
      );
    }
  }

  const box = previewDesign.qrBox;
  const padFrac = innerPaddingPct / 100;
  const innerSideFrac = Math.min(box.width, box.height) * (1 - padFrac * 2);
  const qrLeftPct = (box.x + (box.width - innerSideFrac) / 2) * 100;
  const qrTopPct = (box.y + (box.height - innerSideFrac) / 2) * 100;
  const qrSidePct = innerSideFrac * 100;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Stand Designs
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
              <Sparkles className="h-3 w-3" /> {STAND_DESIGNS.length} Ready
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Pick any cute Google Review NFC+QR design — every product&apos;s QR drops perfectly inside the white box, ready to print as PNG or PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={exportState.active}
            onClick={handleDownloadSinglePng}
          >
            <Download className="h-4 w-4" /> Single PNG
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={exportState.active || selectedProducts.length === 0}
            onClick={handleDownloadBulkZip}
          >
            <FileArchive className="h-4 w-4" /> ZIP ({selectedProducts.length})
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={exportState.active || selectedProducts.length === 0}
            onClick={handleDownloadBulkPdf}
          >
            <FileText className="h-4 w-4" /> PDF ({selectedProducts.length})
          </Button>
        </div>
      </div>

      {/* Export Progress */}
      {exportState.active && (
        <Card className="p-3.5 border-accent/40 bg-accent-soft/40">
          <div className="flex items-center justify-between text-xs font-medium text-foreground">
            <span>{exportState.label}</span>
            <span className="font-mono">
              {exportState.current}/{exportState.total}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-150"
              style={{
                width: `${
                  exportState.total > 0
                    ? Math.round((exportState.current / exportState.total) * 100)
                    : 15
                }%`,
              }}
            />
          </div>
        </Card>
      )}

      {/* Design Gallery — Pick Any of the 9 Designs */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              1. Choose Your Stand Design ({STAND_DESIGNS.length})
            </h2>
            <p className="text-xs text-muted">
              Tap any card to preview live with your QR code — or enable Variety Mix to rotate all 9 designs across a bulk order.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVarietyMix((v) => !v)}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors active:scale-95",
              varietyMix
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
            )}
          >
            <Shuffle className="h-3.5 w-3.5" />
            Variety Mix (All 9)
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
          {STAND_DESIGNS.map((design) => {
            const active = !varietyMix && selectedDesignId === design.id;
            return (
              <button
                key={design.id}
                type="button"
                onClick={() => {
                  setVarietyMix(false);
                  setSelectedDesignId(design.id);
                }}
                className={cn(
                  "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-surface p-1 text-left transition-colors active:scale-[0.97]",
                  active
                    ? "border-accent ring-2 ring-accent/35"
                    : varietyMix
                      ? "border-accent/40"
                      : "border-border hover:border-border-strong"
                )}
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-surface-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={design.imagePath}
                    alt={design.name}
                    loading="eager"
                    className="h-full w-full object-cover"
                  />
                  {active && (
                    <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-ink shadow-sm">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <span className="mt-1 truncate px-0.5 text-[10px] font-semibold text-foreground">
                  {design.name}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Main Studio Area: Live Preview + Controls + Products Picker */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Live Print Preview */}
        <Card className="p-4 sm:p-5 xl:col-span-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-foreground">
                {previewDesign.name}
                {varietyMix && (
                  <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                    Mix #{(previewIndex % STAND_DESIGNS.length) + 1}
                  </span>
                )}
              </h2>
              <p className="truncate text-[11px] text-muted">
                {previewProduct
                  ? `${previewProduct.product_code} · ${previewProduct.name}`
                  : "Sample QR Preview"}
              </p>
            </div>

            {selectedProducts.length > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8"
                  aria-label="Previous product"
                  onClick={() =>
                    setPreviewIndex(
                      (i) => (i - 1 + selectedProducts.length) % selectedProducts.length
                    )
                  }
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="min-w-[44px] text-center font-mono text-[11px] text-muted">
                  {(previewIndex % selectedProducts.length) + 1}/{selectedProducts.length}
                </span>
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8"
                  aria-label="Next product"
                  onClick={() =>
                    setPreviewIndex((i) => (i + 1) % selectedProducts.length)
                  }
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[460px] overflow-hidden rounded-2xl border border-border bg-white shadow-md select-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewDesign.imagePath}
              alt={previewDesign.name}
              className="h-full w-full object-cover"
            />
            {previewQrUrl && (
              <div
                className="pointer-events-none absolute flex items-center justify-center bg-white"
                style={{
                  left: `${qrLeftPct}%`,
                  top: `${qrTopPct}%`,
                  width: `${qrSidePct}%`,
                  height: `${qrSidePct}%`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewQrUrl}
                  alt="Live QR code preview"
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            {showCodeTag && previewProduct && (
              <span
                className="pointer-events-none absolute right-[2.5%] bottom-[1.8%] font-mono text-[10px] font-semibold opacity-60"
                style={{ color: previewDesign.matchedQrColor }}
              >
                {previewProduct.product_code}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
            <span className="truncate font-mono">{previewQrLink}</span>
            <Link
              href="/print-studio"
              className="inline-flex shrink-0 items-center gap-1 font-medium text-accent hover:underline"
            >
              <Printer className="h-3.5 w-3.5" /> Custom Upload Studio
            </Link>
          </div>
        </Card>

        {/* QR & Export Settings */}
        <Card className="p-4 sm:p-5 xl:col-span-4 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-foreground">2. QR &amp; Print Options</h2>
          </div>

          <div>
            <Label>Print Size &amp; Resolution</Label>
            <Select
              value={printSizeId}
              onChange={(e) => setPrintSizeId(e.target.value)}
            >
              {STAND_PRINT_SIZES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label>QR Ink Color</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "match", label: "Match Art" },
                  { id: "black", label: "Pure Black" },
                  { id: "custom", label: "Custom" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setColorMode(opt.id)}
                  className={cn(
                    "h-9 cursor-pointer rounded-lg border text-xs font-medium transition-colors active:scale-95",
                    colorMode === opt.id
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {colorMode === "custom" && (
              <div className="mt-2 flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-2.5">
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  className="w-full bg-transparent font-mono text-xs text-foreground focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <Label>Dots</Label>
              <Select
                value={dotsType}
                onChange={(e) => setDotsType(e.target.value as QrDotType)}
                className="text-xs px-2"
              >
                <option value="square">Classic</option>
                <option value="rounded">Rounded</option>
                <option value="dots">Dots</option>
                <option value="classy-rounded">Classy</option>
                <option value="extra-rounded">Smooth</option>
              </Select>
            </div>
            <div>
              <Label>Corners</Label>
              <Select
                value={cornersSquareType}
                onChange={(e) =>
                  setCornersSquareType(e.target.value as QrCornerSquareType)
                }
                className="text-xs px-2"
              >
                <option value="extra-rounded">Rounded</option>
                <option value="square">Square</option>
                <option value="dot">Circle</option>
              </Select>
            </div>
            <div>
              <Label>Center</Label>
              <Select
                value={cornersDotType}
                onChange={(e) =>
                  setCornersDotType(e.target.value as QrCornerDotType)
                }
                className="text-xs px-2"
              >
                <option value="dot">Dot</option>
                <option value="square">Square</option>
              </Select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-foreground/85">White Box Margin</span>
              <span className="font-mono text-muted">{innerPaddingPct}%</span>
            </div>
            <input
              type="range"
              min={3}
              max={15}
              step={1}
              value={innerPaddingPct}
              onChange={(e) => setInnerPaddingPct(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </div>

          <div className="space-y-2.5 border-t border-border pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted">Include product center logo (if set)</span>
              <Switch checked={useProductLogo} onCheckedChange={setUseProductLogo} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Tiny Product ID watermark (TS-0001)</span>
              <Switch checked={showCodeTag} onCheckedChange={setShowCodeTag} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">PDF crop marks for cutting</span>
              <Switch checked={addCropMarks} onCheckedChange={setAddCropMarks} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t border-border pt-3 sm:grid-cols-2">
            <Button
              variant="primary"
              className="w-full"
              disabled={exportState.active}
              onClick={handleDownloadSinglePng}
            >
              <Download className="h-4 w-4" /> Download PNG
            </Button>
            <Button
              variant="outline"
              className="w-full"
              disabled={exportState.active || selectedProducts.length === 0}
              onClick={handleDownloadBulkZip}
            >
              <FileArchive className="h-4 w-4" /> Bulk ZIP ({selectedProducts.length})
            </Button>
          </div>
        </Card>

        {/* Product / Batch Picker */}
        <Card className="p-4 sm:p-5 xl:col-span-3 flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-foreground">
            3. Select Products ({selectedProducts.length})
          </h2>

          <Select
            value={batchFilter}
            onChange={(e) => handleBatchChange(e.target.value)}
          >
            <option value="all">All products ({products.length})</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search TS-0001 or name..."
              className="h-8.5 pl-8 text-xs"
            />
          </div>

          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={() => setSelectedIds(new Set(visibleProducts.map((p) => p.id)))}
            >
              Select All
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </Button>
          </div>

          <div className="max-h-[380px] flex-1 space-y-1.5 overflow-y-auto pr-1">
            {visibleProducts.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted">
                No products found.
              </p>
            ) : (
              visibleProducts.map((p, idx) => {
                const checked = selectedIds.has(p.id);
                const assignedDesign = varietyMix
                  ? STAND_DESIGNS[idx % STAND_DESIGNS.length]
                  : activeDesign;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(p.id)) next.delete(p.id);
                        else next.add(p.id);
                        return next;
                      });
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors",
                      checked
                        ? "border-accent/40 bg-accent-soft/50"
                        : "border-border hover:bg-surface-muted/40"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        checked
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-border-strong bg-surface"
                      )}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono text-[11px] font-semibold text-foreground">
                        {p.product_code}
                      </div>
                      <div className="truncate text-[11px] text-muted">{p.name}</div>
                    </div>
                    <span
                      title={assignedDesign.name}
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: assignedDesign.accentSwatch }}
                    />
                  </button>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
