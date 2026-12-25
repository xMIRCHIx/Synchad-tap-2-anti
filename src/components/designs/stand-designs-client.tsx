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
  ImageIcon,
  Palette,
  Printer,
  Search,
  Shuffle,
  Sparkles,
  Wand2,
} from "lucide-react";
import JSZip from "jszip";
import { PDFDocument, rgb } from "pdf-lib";
import { toast } from "sonner";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  Select,
  Switch,
} from "@/components/ui/primitives";
import {
  COMBO_DESIGNS,
  DESIGN_PLATFORMS,
  DESIGN_STYLES,
  STAND_DESIGNS,
  STAND_PRINT_SIZES,
  type DesignPlatform,
  type DesignStyle,
  type StandDesign,
} from "@/lib/stand-designs";
import { ComboStandStudio } from "@/components/designs/combo-stand-studio";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";
import { drawMicroIdTag } from "@/lib/id-tag";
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
type ExportFormat = "png" | "jpeg";

const STORAGE_ASSIGNMENTS_KEY = "tapsync-stand-design-assignments-v1";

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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, format: ExportFormat): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mime = format === "jpeg" ? "image/jpeg" : "image/png";
    const quality = format === "jpeg" ? 0.95 : 1.0;
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`${format.toUpperCase()} encoding failed`))),
      mime,
      quality
    );
  });
}

function getDesignById(id: string | undefined): StandDesign {
  return STAND_DESIGNS.find((d) => d.id === id) ?? STAND_DESIGNS[0];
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

  // Clean separate views: Google Reviews | Instagram | WhatsApp | 4-in-1 Combo | All
  const [platformTab, setPlatformTab] = React.useState<DesignPlatform | "combo_4in1" | "all">("google_review");
  const [styleFilter, setStyleFilter] = React.useState<DesignStyle | "all">("all");
  const [selectedDesignId, setSelectedDesignId] = React.useState<string>(STAND_DESIGNS[0].id);

  // Per-business custom design map: { [productId]: designId } (persisted in localStorage)
  const [assignments, setAssignments] = React.useState<Record<string, string>>({});
  const [pickerTarget, setPickerTarget] = React.useState<StandProductItem | null>(null);
  const [pickerPlatform, setPickerPlatform] = React.useState<DesignPlatform | "all">("google_review");
  const [pickerStyle, setPickerStyle] = React.useState<DesignStyle | "all">("all");

  // Load saved per-business design assignments once on mount
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ASSIGNMENTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed && typeof parsed === "object") setAssignments(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistAssignments = React.useCallback((next: Record<string, string>) => {
    setAssignments(next);
    try {
      localStorage.setItem(STORAGE_ASSIGNMENTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  // QR & Print appearance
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
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>("png");
  const [addCropMarks, setAddCropMarks] = React.useState(false);

  // Product / batch filter & selection
  const [batchFilter, setBatchFilter] = React.useState(initialBatch);
  const [search, setSearch] = React.useState("");
  const STORAGE_SELECTED_KEY = "tapsync-stand-designs-selected-v1";
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => {
    if (initialIdsParam) {
      return new Set(initialIdsParam.split(",").filter(Boolean));
    }
    if (initialBatch !== "all") {
      return new Set(products.filter((p) => p.batch_id === initialBatch).map((p) => p.id));
    }
    // Start empty so only products the user selects are included
    return new Set();
  });
  const [selectionHydrated, setSelectionHydrated] = React.useState(false);
  const lastClickedIdxRef = React.useRef<number | null>(null);

  // Restore last manual selection on mount (only when no explicit ?ids= or ?batch= param)
  React.useEffect(() => {
    if (!initialIdsParam && initialBatch === "all") {
      try {
        const raw = localStorage.getItem(STORAGE_SELECTED_KEY);
        if (raw) {
          const validIds = new Set(products.map((p) => p.id));
          const arr = JSON.parse(raw) as unknown;
          if (Array.isArray(arr)) {
            setSelectedIds(new Set(arr.filter((id): id is string => typeof id === "string" && validIds.has(id))));
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    setSelectionHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!selectionHydrated) return;
    try {
      localStorage.setItem(STORAGE_SELECTED_KEY, JSON.stringify(Array.from(selectedIds)));
    } catch {
      // Ignore quota errors
    }
  }, [selectionHydrated, selectedIds]);
  const [previewIndex, setPreviewIndex] = React.useState(0);

  // Live preview QR data URL
  const [previewQrUrl, setPreviewQrUrl] = React.useState<string>("");
  const [exportState, setExportState] = React.useState<{
    active: boolean;
    label: string;
    current: number;
    total: number;
  }>({ active: false, label: "", current: 0, total: 0 });

  // Filtered designs for main gallery
  const platformDesigns = React.useMemo(() => {
    if (platformTab === "all") return STAND_DESIGNS;
    if (platformTab === "combo_4in1") return [];
    return STAND_DESIGNS.filter((d) => d.platform === platformTab);
  }, [platformTab]);

  const filteredDesigns = React.useMemo(() => {
    if (styleFilter === "all") return platformDesigns;
    return platformDesigns.filter((d) => d.style === styleFilter);
  }, [platformDesigns, styleFilter]);

  const activeDesign = getDesignById(selectedDesignId);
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

  // Resolves the design used for a specific business (falls back to activeDesign)
  const getDesignForProduct = React.useCallback(
    (product: StandProductItem | null): StandDesign => {
      if (!product) return activeDesign;
      const customId = assignments[product.id];
      return customId ? getDesignById(customId) : activeDesign;
    },
    [assignments, activeDesign]
  );

  const previewDesign = getDesignForProduct(previewProduct);
  const previewQrLink = previewProduct
    ? buildQrLink(previewProduct.qr_short_code, baseUrl)
    : `${baseUrl}/q/sample1`;

  // Count how many selected businesses have custom distinct designs
  const assignedDistinctCount = React.useMemo(() => {
    const ids = new Set<string>();
    for (const p of selectedProducts) {
      ids.add(getDesignForProduct(p).id);
    }
    return ids.size;
  }, [selectedProducts, getDesignForProduct]);

  // Live styled QR inside the preview white box (skipped for NFC tap-only designs)
  React.useEffect(() => {
    if (previewDesign.tapOnly) {
      setPreviewQrUrl("");
      return;
    }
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

    // Skip QR overlay on NFC tap-only designs (no white QR box)
    if (!design.tapOnly) {
      const box = design.qrBox;
      const bx = box.x * outputPx;
      const by = box.y * outputPx;
      const bw = box.width * outputPx;
      const bh = box.height * outputPx;

      const padRatio = innerPaddingPct / 100;
      const innerSide = Math.round(Math.min(bw, bh) * (1 - padRatio * 2));
      const dx = Math.round(bx + (bw - innerSide) / 2);
      const dy = Math.round(by + (bh - innerSide) / 2);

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
    }

    if (showCodeTag && product) {
      drawMicroIdTag({
        ctx,
        text: product.product_code,
        drawX: 0,
        drawY: 0,
        drawW: outputPx,
        drawH: outputPx,
        matchedDarkInk: design.matchedQrColor,
        style: "camouflage",
        position: "bottom-right",
      });
    }

    return canvas;
  }

  function handleApplyDesignToSelected() {
    if (selectedProducts.length === 0) {
      toast.error("Select at least one product first");
      return;
    }
    const next = { ...assignments };
    for (const p of selectedProducts) {
      next[p.id] = activeDesign.id;
    }
    persistAssignments(next);
    toast.success(`Applied "${activeDesign.name}" to ${selectedProducts.length} selected business(es)`);
  }

  function handleVarietyMixSelected() {
    if (selectedProducts.length === 0) {
      toast.error("Select at least one product first");
      return;
    }
    const pool = filteredDesigns.length > 0 ? filteredDesigns : STAND_DESIGNS;
    const next = { ...assignments };
    selectedProducts.forEach((p, idx) => {
      next[p.id] = pool[idx % pool.length].id;
    });
    persistAssignments(next);
    toast.success(
      `Mixed ${Math.min(pool.length, selectedProducts.length)} different designs across ${selectedProducts.length} business(es)!`
    );
  }

  function handleSelectDesignCard(design: StandDesign) {
    setSelectedDesignId(design.id);
    // If previewing a product that had a custom override, update it so tap feels instant
    if (previewProduct) {
      persistAssignments({ ...assignments, [previewProduct.id]: design.id });
    }
  }

  async function handleDownloadSingle() {
    const ext = exportFormat === "jpeg" ? "jpg" : "png";
    setExportState({
      active: true,
      label: `Rendering ${previewDesign.name} (${ext.toUpperCase()})...`,
      current: 1,
      total: 1,
    });
    try {
      const canvas = await renderStandCanvas(previewDesign, previewProduct, printSize.pixels);
      const blob = await canvasToBlob(canvas, exportFormat);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const code = previewProduct?.product_code || "sample";
      a.download = `${code}-${previewDesign.id}-${printSize.pixels}px.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${ext.toUpperCase()} (${printSize.pixels}×${printSize.pixels}px)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExportState({ active: false, label: "", current: 0, total: 0 });
    }
  }

  async function handleDownloadBulkZip() {
    if (selectedProducts.length === 0) {
      toast.error("Select at least one product first");
      return;
    }
    const ext = exportFormat === "jpeg" ? "jpg" : "png";
    setExportState({
      active: true,
      label: `Preparing bulk ${ext.toUpperCase()} ZIP...`,
      current: 0,
      total: selectedProducts.length,
    });
    try {
      const zip = new JSZip();
      for (let i = 0; i < selectedProducts.length; i++) {
        const p = selectedProducts[i];
        const design = getDesignForProduct(p);
        const canvas = await renderStandCanvas(design, p, printSize.pixels);
        const blob = await canvasToBlob(canvas, exportFormat);
        const safeName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 26);
        zip.file(`${p.product_code}-${design.id}-${safeName}.${ext}`, blob);
        setExportState({
          active: true,
          label: `Rendered ${p.product_code} → ${design.name}`,
          current: i + 1,
          total: selectedProducts.length,
        });
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tapsync-stands-${selectedProducts.length}-${ext}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        `Downloaded ZIP with ${selectedProducts.length} ${ext.toUpperCase()} file(s) (${assignedDistinctCount} design${assignedDistinctCount === 1 ? "" : "s"})!`
      );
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
        const design = getDesignForProduct(p);
        const canvas = await renderStandCanvas(design, p, printSize.pixels);
        const blob = await canvasToBlob(canvas, exportFormat === "jpeg" ? "jpeg" : "png");
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const img =
          exportFormat === "jpeg" ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);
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
          label: `Added page ${i + 1}: ${p.product_code} (${design.name})`,
          current: i + 1,
          total: selectedProducts.length,
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tapsync-stands-${selectedProducts.length}p.pdf`;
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

  const pickerDesigns = React.useMemo(() => {
    return STAND_DESIGNS.filter((d) => {
      if (pickerPlatform !== "all" && d.platform !== pickerPlatform) return false;
      if (pickerStyle !== "all" && d.style !== pickerStyle) return false;
      return true;
    });
  }, [pickerPlatform, pickerStyle]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Stand Designs
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
              <Sparkles className="h-3 w-3" /> {STAND_DESIGNS.length} Ready
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Separate clean views for Google Reviews, Instagram &amp; WhatsApp — assign different designs per business and export all at once as PNG, JPEG, ZIP, or PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/sheet-print"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft px-3 text-xs font-semibold text-accent transition hover:opacity-90"
          >
            <Printer className="h-3.5 w-3.5" /> A4 Sheet Collage
          </Link>
          <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-xs font-semibold">
            {(["png", "jpeg"] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setExportFormat(fmt)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 uppercase transition-colors",
                  exportFormat === fmt
                    ? "bg-foreground text-background"
                    : "text-muted hover:text-foreground"
                )}
              >
                {fmt}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={exportState.active}
            onClick={handleDownloadSingle}
          >
            <Download className="h-4 w-4" /> Single {exportFormat.toUpperCase()}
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

      {/* Platform Separate View Tabs + Sub-Style Filter Gallery */}
      <Card className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Platform Tabs: Google Reviews / Instagram / WhatsApp / 4-in-1 Combo / All */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {DESIGN_PLATFORMS.filter((t) => t.id !== "all").map((tab) => {
              const count = STAND_DESIGNS.filter((d) => d.platform === tab.id).length;
              const active = platformTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setPlatformTab(tab.id);
                    setStyleFilter("all");
                  }}
                  className={cn(
                    "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors active:scale-95",
                    active
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                      active ? "bg-accent/15 text-accent" : "bg-surface-muted text-muted"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setPlatformTab("combo_4in1");
                setStyleFilter("all");
              }}
              className={cn(
                "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors active:scale-95",
                platformTab === "combo_4in1"
                  ? "border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
              )}
            >
              <span>4-in-1 Combo</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                  platformTab === "combo_4in1"
                    ? "bg-amber-500 text-white"
                    : "bg-surface-muted text-muted"
                )}
              >
                {COMBO_DESIGNS.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlatformTab("all");
                setStyleFilter("all");
              }}
              className={cn(
                "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors active:scale-95",
                platformTab === "all"
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
              )}
            >
              <span>All Designs</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px]",
                  platformTab === "all" ? "bg-accent/15 text-accent" : "bg-surface-muted text-muted"
                )}
              >
                {STAND_DESIGNS.length}
              </span>
            </button>
          </div>

          {/* Bulk Quick Actions */}
          {platformTab !== "combo_4in1" && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={selectedProducts.length === 0}
                onClick={handleApplyDesignToSelected}
              >
                <Wand2 className="h-3.5 w-3.5 text-accent" /> Apply to All Selected
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={selectedProducts.length === 0 || filteredDesigns.length === 0}
                onClick={handleVarietyMixSelected}
              >
                <Shuffle className="h-3.5 w-3.5 text-accent" /> Mix View ({filteredDesigns.length})
              </Button>
            </div>
          )}
        </div>

        {/* Sub-style Filter Chips */}
        {platformDesigns.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {DESIGN_STYLES.map((st) => {
              const count =
                st.id === "all"
                  ? platformDesigns.length
                  : platformDesigns.filter((d) => d.style === st.id).length;
              if (st.id !== "all" && count === 0) return null;
              const active = styleFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStyleFilter(st.id)}
                  className={cn(
                    "inline-flex h-7.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-colors",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-surface-muted/40 text-muted hover:text-foreground"
                  )}
                >
                  {st.label}
                  <span className="font-mono opacity-75">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Gallery Grid or Clean Empty State (hidden for 4-in-1 Combo tab which renders its own studio below) */}
        {platformTab === "combo_4in1" ? null : filteredDesigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface-muted/25 px-6 py-12 text-center">
            <ImageIcon className="mx-auto mb-2.5 h-8 w-8 text-muted/50" />
            <p className="text-sm font-semibold text-foreground">
              {DESIGN_PLATFORMS.find((p) => p.id === platformTab)?.label} Templates Coming Soon
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-muted">
              {DESIGN_PLATFORMS.find((p) => p.id === platformTab)?.emptyHint}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-9">
            {filteredDesigns.map((design) => {
              const active = previewDesign.id === design.id;
              return (
                <button
                  key={design.id}
                  type="button"
                  onClick={() => handleSelectDesignCard(design)}
                  className={cn(
                    "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-surface p-1 text-left transition-colors active:scale-[0.97]",
                    active
                      ? "border-accent ring-2 ring-accent/35"
                      : "border-border hover:border-border-strong"
                  )}
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={design.imagePath}
                      alt={design.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {design.tapOnly && (
                      <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-white">
                        Tap Only
                      </span>
                    )}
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
        )}
      </Card>

      {platformTab === "combo_4in1" ? (
        <ComboStandStudio products={products} baseUrl={baseUrl} />
      ) : (
      /* Main Studio Area: Live Preview + Options + Per-Business Products Picker */
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Live Print Preview */}
        <Card className="p-4 sm:p-5 xl:col-span-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-foreground flex items-center gap-2">
                <span className="truncate">{previewDesign.name}</span>
                {previewDesign.tapOnly && (
                  <span className="shrink-0 rounded-full border border-blue-500/25 bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                    NFC Tap-Only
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
            {previewQrUrl && !previewDesign.tapOnly && (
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
              <Printer className="h-3.5 w-3.5" /> Custom Upload
            </Link>
          </div>
        </Card>

        {/* QR & Export Settings */}
        <Card className="p-4 sm:p-5 xl:col-span-3 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-accent" />
            <h2 className="text-sm font-semibold text-foreground">2. QR &amp; Print</h2>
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
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "match", label: "Match" },
                  { id: "black", label: "Black" },
                  { id: "custom", label: "Custom" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setColorMode(opt.id)}
                  className={cn(
                    "h-8.5 cursor-pointer rounded-lg border text-xs font-medium transition-colors active:scale-95",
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

          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label>Dots</Label>
              <Select
                value={dotsType}
                onChange={(e) => setDotsType(e.target.value as QrDotType)}
                className="text-xs px-1.5"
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
                className="text-xs px-1.5"
              >
                <option value="extra-rounded">Round</option>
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
                className="text-xs px-1.5"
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Center logo (if set)</span>
              <Switch checked={useProductLogo} onCheckedChange={setUseProductLogo} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Tiny Product ID tag</span>
              <Switch checked={showCodeTag} onCheckedChange={setShowCodeTag} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">PDF crop marks</span>
              <Switch checked={addCropMarks} onCheckedChange={setAddCropMarks} />
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <Button
              variant="primary"
              className="w-full"
              disabled={exportState.active}
              onClick={handleDownloadSingle}
            >
              <Download className="h-4 w-4" /> Download {exportFormat.toUpperCase()}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={exportState.active || selectedProducts.length === 0}
                onClick={handleDownloadBulkZip}
              >
                <FileArchive className="h-3.5 w-3.5" /> ZIP ({selectedProducts.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={exportState.active || selectedProducts.length === 0}
                onClick={handleDownloadBulkPdf}
              >
                <FileText className="h-3.5 w-3.5" /> PDF ({selectedProducts.length})
              </Button>
            </div>
          </div>
        </Card>

        {/* Per-Business Design Assignment & Selection List */}
        <Card className="p-4 sm:p-5 xl:col-span-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                3. Products ({selectedProducts.length} selected)
              </h2>
              <p className="text-[11px] text-muted">
                {assignedDistinctCount > 1
                  ? `${assignedDistinctCount} different designs assigned — bulk export keeps each!`
                  : "Tap a design thumbnail on any row to customize per business."}
              </p>
            </div>
          </div>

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
              placeholder="Search TS-0001 or business..."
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

          <p className="text-[10px] text-muted">
            Tip: Hold <kbd className="rounded border border-border bg-surface-muted px-1 font-mono text-[9px]">Shift</kbd> + click to tick/untick a range.
          </p>

          <div className="max-h-[400px] flex-1 space-y-1.5 overflow-y-auto pr-1 select-none">
            {visibleProducts.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted">
                No products found.
              </p>
            ) : (
              visibleProducts.map((p, idx) => {
                const checked = selectedIds.has(p.id);
                const assigned = getDesignForProduct(p);
                const isPreviewing = previewProduct?.id === p.id;
                const selIdx = selectedProducts.findIndex((sp) => sp.id === p.id);

                return (
                  <div
                    key={p.id}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2 py-1.5 transition-colors",
                      isPreviewing
                        ? "border-accent bg-accent-soft/60"
                        : checked
                          ? "border-accent/30 bg-surface-muted/40"
                          : "border-border hover:bg-surface-muted/30"
                    )}
                  >
                    <button
                      type="button"
                      aria-label={`Select ${p.product_code}`}
                      onClick={(e) => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          const willCheck = !prev.has(p.id);
                          if (e.shiftKey && lastClickedIdxRef.current !== null) {
                            const start = Math.min(lastClickedIdxRef.current, idx);
                            const end = Math.max(lastClickedIdxRef.current, idx);
                            for (let i = start; i <= end; i++) {
                              const item = visibleProducts[i];
                              if (!item) continue;
                              if (willCheck) next.add(item.id);
                              else next.delete(item.id);
                            }
                          } else {
                            if (willCheck) next.add(p.id);
                            else next.delete(p.id);
                          }
                          return next;
                        });
                        lastClickedIdxRef.current = idx;
                      }}
                      className={cn(
                        "flex h-4.5 w-4.5 shrink-0 cursor-pointer items-center justify-center rounded border",
                        checked
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-border-strong bg-surface"
                      )}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (selIdx >= 0) setPreviewIndex(selIdx);
                        else {
                          setSelectedIds((prev) => new Set(prev).add(p.id));
                          setPreviewIndex(selectedProducts.length);
                        }
                      }}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="truncate font-mono text-[11px] font-semibold text-foreground">
                        {p.product_code}
                      </div>
                      <div className="truncate text-[11px] text-muted">
                        {p.customers?.business_name || p.name}
                      </div>
                    </button>

                    {/* Per-business design picker thumbnail */}
                    <button
                      type="button"
                      title={`Design: ${assigned.name} — tap to change for ${p.product_code}`}
                      onClick={() => {
                        setPickerTarget(p);
                        setPickerPlatform("google_review");
                        setPickerStyle("all");
                      }}
                      className="group flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface p-1 pr-2 text-left transition-colors hover:border-accent active:scale-95"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assigned.imagePath}
                        alt={assigned.name}
                        className="h-7 w-7 rounded object-cover"
                      />
                      <span className="max-w-[68px] truncate text-[10px] font-medium text-foreground group-hover:text-accent">
                        {assigned.name.split(" ").slice(0, 2).join(" ")}
                      </span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>
      )}

      {/* Per-Business Design Picker Modal */}
      <Modal
        open={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        title={`Pick Design · ${pickerTarget?.product_code || ""}`}
        description={pickerTarget?.customers?.business_name || pickerTarget?.name || ""}
        size="lg"
      >
        {pickerTarget && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {DESIGN_PLATFORMS.map((tab) => {
                const count =
                  tab.id === "all"
                    ? STAND_DESIGNS.length
                    : STAND_DESIGNS.filter((d) => d.platform === tab.id).length;
                if (count === 0) return null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPickerPlatform(tab.id);
                      setPickerStyle("all");
                    }}
                    className={cn(
                      "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium",
                      pickerPlatform === tab.id
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border text-muted hover:text-foreground"
                    )}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DESIGN_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPickerStyle(st.id)}
                  className={cn(
                    "inline-flex h-7 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-medium",
                    pickerStyle === st.id
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-surface-muted/40 text-muted hover:text-foreground"
                  )}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
              {pickerDesigns.map((d) => {
                const isCurrent = getDesignForProduct(pickerTarget).id === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      persistAssignments({ ...assignments, [pickerTarget.id]: d.id });
                      toast.success(`${pickerTarget.product_code} → ${d.name}`);
                      setPickerTarget(null);
                    }}
                    className={cn(
                      "relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-surface p-1 text-left transition-colors active:scale-95",
                      isCurrent
                        ? "border-accent ring-2 ring-accent/35"
                        : "border-border hover:border-accent"
                    )}
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.imagePath} alt={d.name} className="h-full w-full object-cover" />
                      {isCurrent && (
                        <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-ink">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <span className="mt-1 truncate px-0.5 text-[10px] font-semibold text-foreground">
                      {d.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
