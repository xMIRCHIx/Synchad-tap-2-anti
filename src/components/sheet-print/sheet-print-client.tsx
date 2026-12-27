"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileText,
  LayoutGrid,
  Maximize2,
  Printer,
  RotateCw,
  Scissors,
  Search,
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
import { STAND_DESIGNS, type StandDesign } from "@/lib/stand-designs";
import type { StandProductItem } from "@/components/designs/stand-designs-client";
import {
  CARD_SIZE_PRESETS,
  MM_PER_INCH,
  PT_PER_MM,
  SHEET_PRESETS,
  buildSheetSlots,
  computeSheetLayout,
  type GridAlign,
  type SheetOrientation,
} from "@/lib/sheet-print";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";
import {
  ID_TAG_POSITIONS,
  ID_TAG_STYLES,
  drawMicroIdTag,
  type IdTagPosition,
  type IdTagStyle,
} from "@/lib/id-tag";
import { buildQrStylingOptions } from "@/lib/qr-export";
import { buildQrLink, cn } from "@/lib/utils";
import type { Batch, QrConfig, WorkspaceSettings } from "@/types/database";

const STORAGE_ASSIGNMENTS_KEY = "tapsync-stand-design-assignments-v1";
const STORAGE_SHEET_STATE_KEY = "tapsync-sheet-print-state-v1";
const STORAGE_EXPORT_LOG_KEY = "tapsync-last-print-exports-v1";

interface PrintExportLogEntry {
  id: string;
  at: string;
  formatLabel: string;
  sheetLabel: string;
  cardLabel: string;
  items: { productId: string; code: string; designId: string; designName: string }[];
}

function getDesignById(id: string | undefined): StandDesign {
  return STAND_DESIGNS.find((d) => d.id === id) ?? STAND_DESIGNS[0];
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

function canvasToBlob(canvas: HTMLCanvasElement, format: "png" | "jpeg"): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mime = format === "jpeg" ? "image/jpeg" : "image/png";
    const quality = format === "jpeg" ? 0.98 : 1.0;
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`${format.toUpperCase()} export failed`))),
      mime,
      quality
    );
  });
}

interface PrintQueueItem {
  key: string;
  product: StandProductItem;
  design: StandDesign;
  copyIndex: number;
}

const EMPTY_SHEET_ITEMS: PrintQueueItem[] = [];

export function SheetPrintClient({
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
  // Per-business design map synced directly from Stand Designs page
  const [assignments, setAssignments] = React.useState<Record<string, string>>({});
  const [defaultDesignId, setDefaultDesignId] = React.useState<string>(STAND_DESIGNS[0].id);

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

  const persistAssignment = React.useCallback((productId: string, designId: string) => {
    setAssignments((prev) => {
      const next = { ...prev, [productId]: designId };
      try {
        localStorage.setItem(STORAGE_ASSIGNMENTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  // Sheet controls
  const [sheetPresetId, setSheetPresetId] = React.useState<string>("a4");
  const [orientation, setOrientation] = React.useState<SheetOrientation>("portrait");
  const [customSheetWmm, setCustomSheetWmm] = React.useState<number>(210);
  const [customSheetHmm, setCustomSheetHmm] = React.useState<number>(297);

  // Card controls
  const [cardPresetId, setCardPresetId] = React.useState<string>("4in");
  const [customUnit, setCustomUnit] = React.useState<"in" | "mm">("in");
  const [customCardW, setCustomCardW] = React.useState<number>(4);
  const [customCardH, setCustomCardH] = React.useState<number>(4);

  // Gap, margin & alignment (in mm)
  const [gapMm, setGapMm] = React.useState<number>(2);
  const [marginMm, setMarginMm] = React.useState<number>(2);
  const [align, setAlign] = React.useState<GridAlign>("top-left");
  const [copiesPerProduct, setCopiesPerProduct] = React.useState<number>(1);

  // Cut lines & card rendering options
  const [showCutLines, setShowCutLines] = React.useState<boolean>(true);
  const [cutMode, setCutMode] = React.useState<"edge" | "gap">("gap");
  const [showCodeTag, setShowCodeTag] = React.useState<boolean>(true);
  const [idTagStyle, setIdTagStyle] = React.useState<IdTagStyle>("camouflage");
  const [idTagPosition, setIdTagPosition] = React.useState<IdTagPosition>("bottom-right");
  const [showSheetFooter, setShowSheetFooter] = React.useState<boolean>(false);
  const [qrColorMode, setQrColorMode] = React.useState<"match" | "black">("match");
  const [innerPaddingPct, setInnerPaddingPct] = React.useState<number>(7);
  const [useProductLogo, setUseProductLogo] = React.useState<boolean>(false);
  const [exportFormat, setExportFormat] = React.useState<"png" | "jpeg">("png");
  const [exportDpi, setExportDpi] = React.useState<number>(300);

  // Product selection & filters
  const [batchFilter, setBatchFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState<string>("");
  // Start empty (never auto-select all products) — automatically restored from last session below
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [stateHydrated, setStateHydrated] = React.useState(false);
  const [exportLog, setExportLog] = React.useState<PrintExportLogEntry[]>([]);
  const lastClickedIdxRef = React.useRef<number | null>(null);
  const [currentSheetIdx, setCurrentSheetIdx] = React.useState<number>(0);

  // Restore last Sheet Print selection, settings & export history on mount (never lose track!)
  React.useEffect(() => {
    const validIds = new Set(products.map((p) => p.id));
    try {
      const rawState = localStorage.getItem(STORAGE_SHEET_STATE_KEY);
      if (rawState) {
        const s = JSON.parse(rawState) as Record<string, unknown>;
        if (Array.isArray(s.selectedIds)) {
          setSelectedIds(new Set(s.selectedIds.filter((id): id is string => typeof id === "string" && validIds.has(id))));
        }
        if (typeof s.sheetPresetId === "string") setSheetPresetId(s.sheetPresetId);
        if (s.orientation === "portrait" || s.orientation === "landscape") setOrientation(s.orientation);
        if (typeof s.cardPresetId === "string") setCardPresetId(s.cardPresetId);
        if (typeof s.gapMm === "number") setGapMm(s.gapMm);
        if (typeof s.marginMm === "number") setMarginMm(s.marginMm);
        if (s.align === "top-left" || s.align === "center") setAlign(s.align);
        if (typeof s.copiesPerProduct === "number") setCopiesPerProduct(s.copiesPerProduct);
        if (typeof s.showCutLines === "boolean") setShowCutLines(s.showCutLines);
        if (s.cutMode === "edge" || s.cutMode === "gap") setCutMode(s.cutMode);
        if (typeof s.showCodeTag === "boolean") setShowCodeTag(s.showCodeTag);
        if (s.idTagStyle === "camouflage" || s.idTagStyle === "faint" || s.idTagStyle === "clear") setIdTagStyle(s.idTagStyle);
        if (
          s.idTagPosition === "bottom-right" ||
          s.idTagPosition === "bottom-center" ||
          s.idTagPosition === "edge" ||
          s.idTagPosition === "top-right"
        ) {
          setIdTagPosition(s.idTagPosition);
        }
        if (s.qrColorMode === "match" || s.qrColorMode === "black") setQrColorMode(s.qrColorMode);
        if (typeof s.innerPaddingPct === "number") setInnerPaddingPct(s.innerPaddingPct);
        if (typeof s.defaultDesignId === "string") setDefaultDesignId(s.defaultDesignId);
        if (s.exportFormat === "png" || s.exportFormat === "jpeg") setExportFormat(s.exportFormat);
        if (typeof s.exportDpi === "number") setExportDpi(s.exportDpi);
      }
      const rawLog = localStorage.getItem(STORAGE_EXPORT_LOG_KEY);
      if (rawLog) {
        const parsed = JSON.parse(rawLog) as PrintExportLogEntry[];
        if (Array.isArray(parsed)) setExportLog(parsed);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setStateHydrated(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save Sheet Print selection & settings whenever changed
  React.useEffect(() => {
    if (!stateHydrated) return;
    try {
      localStorage.setItem(
        STORAGE_SHEET_STATE_KEY,
        JSON.stringify({
          selectedIds: Array.from(selectedIds),
          sheetPresetId,
          orientation,
          cardPresetId,
          gapMm,
          marginMm,
          align,
          copiesPerProduct,
          showCutLines,
          cutMode,
          showCodeTag,
          idTagStyle,
          idTagPosition,
          qrColorMode,
          innerPaddingPct,
          defaultDesignId,
          exportFormat,
          exportDpi,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [
    stateHydrated,
    selectedIds,
    sheetPresetId,
    orientation,
    cardPresetId,
    gapMm,
    marginMm,
    align,
    copiesPerProduct,
    showCutLines,
    cutMode,
    showCodeTag,
    idTagStyle,
    idTagPosition,
    qrColorMode,
    innerPaddingPct,
    defaultDesignId,
    exportFormat,
    exportDpi,
  ]);

  const [exportState, setExportState] = React.useState<{
    active: boolean;
    label: string;
    current: number;
    total: number;
  }>({ active: false, label: "", current: 0, total: 0 });

  // Compute physical sheet dimensions in mm
  const rawSheet = React.useMemo(() => {
    const preset = SHEET_PRESETS.find((s) => s.id === sheetPresetId) ?? SHEET_PRESETS[0];
    if (preset.id === "custom") {
      return {
        w: Math.max(50, Math.min(1000, Number(customSheetWmm) || 210)),
        h: Math.max(50, Math.min(1000, Number(customSheetHmm) || 297)),
      };
    }
    return { w: preset.widthMm, h: preset.heightMm };
  }, [sheetPresetId, customSheetWmm, customSheetHmm]);

  const sheetWmm = orientation === "portrait" ? Math.min(rawSheet.w, rawSheet.h) : Math.max(rawSheet.w, rawSheet.h);
  const sheetHmm = orientation === "portrait" ? Math.max(rawSheet.w, rawSheet.h) : Math.min(rawSheet.w, rawSheet.h);

  // Compute physical card dimensions in mm
  const { cardWmm, cardHmm } = React.useMemo(() => {
    if (cardPresetId === "custom") {
      const mul = customUnit === "in" ? MM_PER_INCH : 1;
      return {
        cardWmm: Math.max(15, Math.min(500, (Number(customCardW) || 4) * mul)),
        cardHmm: Math.max(15, Math.min(500, (Number(customCardH) || 4) * mul)),
      };
    }
    const preset = CARD_SIZE_PRESETS.find((c) => c.id === cardPresetId) ?? CARD_SIZE_PRESETS[3];
    return { cardWmm: preset.widthMm, cardHmm: preset.heightMm };
  }, [cardPresetId, customUnit, customCardW, customCardH]);

  const layout = React.useMemo(
    () =>
      computeSheetLayout({
        sheetWmm,
        sheetHmm,
        cardWmm,
        cardHmm,
        gapMm,
        marginMm,
        align,
      }),
    [sheetWmm, sheetHmm, cardWmm, cardHmm, gapMm, marginMm, align]
  );

  const slots = React.useMemo(() => buildSheetSlots(layout), [layout]);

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

  const getDesignForProduct = React.useCallback(
    (product: StandProductItem): StandDesign => {
      const customId = assignments[product.id];
      return customId ? getDesignById(customId) : getDesignById(defaultDesignId);
    },
    [assignments, defaultDesignId]
  );

  // Build flat print queue (handles copies per product)
  const queue = React.useMemo<PrintQueueItem[]>(() => {
    const safeCopies = Math.max(1, Math.min(50, Math.floor(copiesPerProduct) || 1));
    const items: PrintQueueItem[] = [];
    for (const p of selectedProducts) {
      const design = getDesignForProduct(p);
      for (let c = 0; c < safeCopies; c++) {
        items.push({ key: `${p.id}-${c}`, product: p, design, copyIndex: c });
      }
    }
    return items;
  }, [selectedProducts, copiesPerProduct, getDesignForProduct]);

  const sheets = React.useMemo<PrintQueueItem[][]>(() => {
    if (layout.perSheet <= 0 || queue.length === 0) return [];
    const pages: PrintQueueItem[][] = [];
    for (let i = 0; i < queue.length; i += layout.perSheet) {
      pages.push(queue.slice(i, i + layout.perSheet));
    }
    return pages;
  }, [queue, layout.perSheet]);

  const safeSheetIdx = Math.min(currentSheetIdx, Math.max(0, sheets.length - 1));
  const activeSheetItems = sheets[safeSheetIdx] ?? EMPTY_SHEET_ITEMS;

  // Cache QR previews for products currently visible on the active sheet
  const [slotQrUrls, setSlotQrUrls] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    let active = true;
    const toRender = activeSheetItems.filter((item) => !item.design.tapOnly);
    if (toRender.length === 0) {
      setSlotQrUrls((prev) => {
        const keys = Object.keys(prev);
        if (keys.length === 0) return prev;
        keys.forEach((k) => URL.revokeObjectURL(prev[k]));
        return {};
      });
      return;
    }

    (async () => {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      const map: Record<string, string> = {};
      const seen = new Set<string>();
      for (const item of toRender) {
        const cacheKey = `${item.product.id}|${item.design.id}|${qrColorMode}|${useProductLogo}`;
        if (seen.has(cacheKey)) continue;
        seen.add(cacheKey);
        const ink = qrColorMode === "match" ? item.design.matchedQrColor : "#000000";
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
          logoUrl: useProductLogo
            ? item.product.qr_config?.logoUrl ?? settings.default_qr_config?.logoUrl ?? null
            : null,
          logoSize: 0.24,
          logoMargin: 4,
        };
        const urlStr = buildQrLink(item.product.qr_short_code, baseUrl);
        const inst = new QRCodeStyling(buildQrStylingOptions(urlStr, cfg, 280));
        const raw = await inst.getRawData("png");
        if (!active || !raw) continue;
        const blob = raw instanceof Blob ? raw : new Blob([new Uint8Array(raw)], { type: "image/png" });
        map[item.product.id] = URL.createObjectURL(blob);
      }
      if (!active) {
        Object.values(map).forEach((u) => URL.revokeObjectURL(u));
        return;
      }
      setSlotQrUrls((prev) => {
        Object.values(prev).forEach((u) => URL.revokeObjectURL(u));
        return map;
      });
    })().catch(() => {});

    return () => {
      active = false;
    };
  }, [activeSheetItems, baseUrl, qrColorMode, useProductLogo, settings.default_qr_config?.logoUrl]);

  // Image cache for fast exports
  const imageCacheRef = React.useRef<Map<string, HTMLImageElement>>(new Map());
  async function getCachedDesignImage(path: string) {
    const existing = imageCacheRef.current.get(path);
    if (existing) return existing;
    const loaded = await loadImage(path);
    imageCacheRef.current.set(path, loaded);
    return loaded;
  }

  async function renderCardCanvas(
    design: StandDesign,
    product: StandProductItem,
    cardPxW: number,
    cardPxH: number
  ): Promise<HTMLCanvasElement> {
    const QRCodeStyling = (await import("qr-code-styling")).default;
    const bgImg = await getCachedDesignImage(design.imagePath);

    const canvas = document.createElement("canvas");
    canvas.width = cardPxW;
    canvas.height = cardPxH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cardPxW, cardPxH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // Draw artwork scaled nicely (cover-fit only if user sets non-square card, exact 1:1 on square cards)
    const srcRatio = bgImg.width / bgImg.height;
    const dstRatio = cardPxW / cardPxH;
    let drawW = cardPxW;
    let drawH = cardPxH;
    let drawX = 0;
    let drawY = 0;
    if (Math.abs(srcRatio - dstRatio) > 0.01) {
      if (srcRatio > dstRatio) {
        drawW = cardPxW;
        drawH = cardPxW / srcRatio;
        drawY = (cardPxH - drawH) / 2;
      } else {
        drawH = cardPxH;
        drawW = cardPxH * srcRatio;
        drawX = (cardPxW - drawW) / 2;
      }
    }
    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

    if (!design.tapOnly) {
      const box = design.qrBox;
      const bx = drawX + box.x * drawW;
      const by = drawY + box.y * drawH;
      const bw = box.width * drawW;
      const bh = box.height * drawH;

      const padRatio = innerPaddingPct / 100;
      const innerSide = Math.round(Math.min(bw, bh) * (1 - padRatio * 2));
      const dx = Math.round(bx + (bw - innerSide) / 2);
      const dy = Math.round(by + (bh - innerSide) / 2);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(dx - 2, dy - 2, innerSide + 4, innerSide + 4);

      const ink = qrColorMode === "match" ? design.matchedQrColor : "#000000";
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
        logoUrl: useProductLogo
          ? product.qr_config?.logoUrl ?? settings.default_qr_config?.logoUrl ?? null
          : null,
        logoSize: 0.24,
        logoMargin: 5,
      };
      const qrSizePx = Math.max(600, Math.round(innerSide * 1.4));
      const inst = new QRCodeStyling(
        buildQrStylingOptions(buildQrLink(product.qr_short_code, baseUrl), cfg, qrSizePx)
      );
      const raw = await inst.getRawData("png");
      if (!raw) throw new Error("QR generation failed");
      const blob = raw instanceof Blob ? raw : new Blob([new Uint8Array(raw)], { type: "image/png" });
      const qrUrl = URL.createObjectURL(blob);
      try {
        const qrImg = await loadImage(qrUrl);
        ctx.drawImage(qrImg, dx, dy, innerSide, innerSide);
      } finally {
        URL.revokeObjectURL(qrUrl);
      }
    }

    if (showCodeTag) {
      drawMicroIdTag({
        ctx,
        text: product.product_code,
        drawX,
        drawY,
        drawW,
        drawH,
        matchedDarkInk: design.matchedQrColor,
        style: idTagStyle,
        position: idTagPosition,
      });
    }

    return canvas;
  }

  /** Renders a complete sheet page onto a high-DPI HTMLCanvasElement */
  async function renderSheetCanvas(
    pageItems: PrintQueueItem[],
    sheetIndex: number,
    totalSheets: number,
    dpi: number
  ): Promise<HTMLCanvasElement> {
    const pxPerMm = dpi / MM_PER_INCH;
    const W = Math.round(layout.sheetWmm * pxPerMm);
    const H = Math.round(layout.sheetHmm * pxPerMm);

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Sheet canvas unavailable");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const cardPxW = Math.round(layout.cardWmm * pxPerMm);
    const cardPxH = Math.round(layout.cardHmm * pxPerMm);

    // Draw cut guide lines (exact card edges = true 4×4 edge-to-edge, or center of gap)
    if (showCutLines && pageItems.length > 0) {
      ctx.save();
      ctx.strokeStyle = cutMode === "edge" ? "#94a3b8" : "#cbd5e1";
      ctx.lineWidth = Math.max(1, Math.round(pxPerMm * 0.16));
      ctx.setLineDash([Math.max(4, Math.round(pxPerMm * 1.4)), Math.max(3, Math.round(pxPerMm * 1.1))]);

      const yTop = Math.max(0, Math.round((layout.offsetYmm - Math.min(4, layout.marginMm)) * pxPerMm));
      const yBot = Math.min(H, Math.round((layout.offsetYmm + layout.gridHmm + Math.min(4, layout.marginMm)) * pxPerMm));
      const xLeft = Math.max(0, Math.round((layout.offsetXmm - Math.min(4, layout.marginMm)) * pxPerMm));
      const xRight = Math.min(W, Math.round((layout.offsetXmm + layout.gridWmm + Math.min(4, layout.marginMm)) * pxPerMm));

      if (cutMode === "edge") {
        const xEdges = new Set<number>();
        const yEdges = new Set<number>();
        for (let i = 0; i < pageItems.length && i < slots.length; i++) {
          const sl = slots[i];
          xEdges.add(Math.round(sl.xMm * pxPerMm));
          xEdges.add(Math.round((sl.xMm + sl.wMm) * pxPerMm));
          yEdges.add(Math.round(sl.yMm * pxPerMm));
          yEdges.add(Math.round((sl.yMm + sl.hMm) * pxPerMm));
        }
        xEdges.forEach((x) => {
          ctx.beginPath();
          ctx.moveTo(x, yTop);
          ctx.lineTo(x, yBot);
          ctx.stroke();
        });
        yEdges.forEach((y) => {
          ctx.beginPath();
          ctx.moveTo(xLeft, y);
          ctx.lineTo(xRight, y);
          ctx.stroke();
        });
      } else {
        for (let c = 0; c <= layout.cols; c++) {
          const xMm =
            c === 0
              ? Math.max(0, layout.offsetXmm - layout.gapMm / 2)
              : c === layout.cols
                ? Math.min(layout.sheetWmm, layout.offsetXmm + layout.gridWmm + layout.gapMm / 2)
                : layout.offsetXmm + c * layout.cardWmm + (c - 0.5) * layout.gapMm;
          const x = Math.round(xMm * pxPerMm);
          ctx.beginPath();
          ctx.moveTo(x, yTop);
          ctx.lineTo(x, yBot);
          ctx.stroke();
        }
        for (let r = 0; r <= layout.rows; r++) {
          const yMm =
            r === 0
              ? Math.max(0, layout.offsetYmm - layout.gapMm / 2)
              : r === layout.rows
                ? Math.min(layout.sheetHmm, layout.offsetYmm + layout.gridHmm + layout.gapMm / 2)
                : layout.offsetYmm + r * layout.cardHmm + (r - 0.5) * layout.gapMm;
          const y = Math.round(yMm * pxPerMm);
          ctx.beginPath();
          ctx.moveTo(xLeft, y);
          ctx.lineTo(xRight, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Draw each placed card at exact true physical mm coordinates
    for (let i = 0; i < pageItems.length && i < slots.length; i++) {
      const item = pageItems[i];
      const slot = slots[i];
      const cardCanvas = await renderCardCanvas(item.design, item.product, cardPxW, cardPxH);
      const dx = Math.round(slot.xMm * pxPerMm);
      const dy = Math.round(slot.yMm * pxPerMm);
      ctx.drawImage(cardCanvas, dx, dy, cardPxW, cardPxH);

      // Subtle hairline border around card if gap is 0 or cut lines enabled
      if (showCutLines) {
        ctx.save();
        ctx.strokeStyle = "rgba(148,163,184,0.35)";
        ctx.lineWidth = 1;
        ctx.strokeRect(dx, dy, cardPxW, cardPxH);
        ctx.restore();
      }
    }

    // Optional tiny footer note in bottom blank space (only when enough room remains)
    if (showSheetFooter && layout.unusedBottomMm >= 5) {
      const fontSize = Math.max(14, Math.round(pxPerMm * 2.2));
      ctx.font = `500 ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      const codes = pageItems.map((it) => it.product.product_code).join(", ");
      ctx.fillText(
        `Sheet ${sheetIndex + 1}/${totalSheets} · ${layout.cardWmm.toFixed(0)}×${layout.cardHmm.toFixed(0)}mm · Gap ${layout.gapMm}mm · ${codes}`,
        Math.round(Math.max(4, layout.offsetXmm) * pxPerMm),
        H - Math.round(2.2 * pxPerMm)
      );
    }

    return canvas;
  }

  async function handleDownloadPdf() {
    if (sheets.length === 0) {
      toast.error(layout.perSheet === 0 ? "Card size is larger than the selected sheet." : "Select at least one product first.");
      return;
    }
    setExportState({
      active: true,
      label: "Building true-scale print PDF...",
      current: 0,
      total: queue.length,
    });
    try {
      const pdfDoc = await PDFDocument.create();
      const pageWpt = layout.sheetWmm * PT_PER_MM;
      const pageHpt = layout.sheetHmm * PT_PER_MM;
      const pxPerMm = exportDpi / MM_PER_INCH;
      const cardPxW = Math.round(layout.cardWmm * pxPerMm);
      const cardPxH = Math.round(layout.cardHmm * pxPerMm);

      let done = 0;
      for (let s = 0; s < sheets.length; s++) {
        const pageItems = sheets[s];
        const page = pdfDoc.addPage([pageWpt, pageHpt]);

        // Vector hairline cut lines (razor-sharp at any printer DPI!)
        if (showCutLines && pageItems.length > 0) {
          const lineColor = cutMode === "edge" ? rgb(0.58, 0.62, 0.68) : rgb(0.75, 0.78, 0.82);
          const pad = Math.min(4, Math.max(0.5, layout.marginMm));
          const yTopPt = pageHpt - Math.max(0, layout.offsetYmm - pad) * PT_PER_MM;
          const yBotPt = pageHpt - Math.min(layout.sheetHmm, layout.offsetYmm + layout.gridHmm + pad) * PT_PER_MM;
          const xLeftPt = Math.max(0, layout.offsetXmm - pad) * PT_PER_MM;
          const xRightPt = Math.min(layout.sheetWmm, layout.offsetXmm + layout.gridWmm + pad) * PT_PER_MM;

          if (cutMode === "edge") {
            const xEdgePts = new Set<number>();
            const yEdgePts = new Set<number>();
            for (let i = 0; i < pageItems.length && i < slots.length; i++) {
              const sl = slots[i];
              xEdgePts.add(Number((sl.xMm * PT_PER_MM).toFixed(2)));
              xEdgePts.add(Number(((sl.xMm + sl.wMm) * PT_PER_MM).toFixed(2)));
              yEdgePts.add(Number((pageHpt - sl.yMm * PT_PER_MM).toFixed(2)));
              yEdgePts.add(Number((pageHpt - (sl.yMm + sl.hMm) * PT_PER_MM).toFixed(2)));
            }
            xEdgePts.forEach((x) => {
              page.drawLine({
                start: { x, y: yTopPt },
                end: { x, y: yBotPt },
                thickness: 0.35,
                color: lineColor,
                dashArray: [2.5, 2.5],
              });
            });
            yEdgePts.forEach((y) => {
              page.drawLine({
                start: { x: xLeftPt, y },
                end: { x: xRightPt, y },
                thickness: 0.35,
                color: lineColor,
                dashArray: [2.5, 2.5],
              });
            });
          } else {
            for (let c = 0; c <= layout.cols; c++) {
              const xMm =
                c === 0
                  ? Math.max(0, layout.offsetXmm - layout.gapMm / 2)
                  : c === layout.cols
                    ? Math.min(layout.sheetWmm, layout.offsetXmm + layout.gridWmm + layout.gapMm / 2)
                    : layout.offsetXmm + c * layout.cardWmm + (c - 0.5) * layout.gapMm;
              const x = xMm * PT_PER_MM;
              page.drawLine({
                start: { x, y: yTopPt },
                end: { x, y: yBotPt },
                thickness: 0.35,
                color: lineColor,
                dashArray: [3, 3],
              });
            }
            for (let r = 0; r <= layout.rows; r++) {
              const yMm =
                r === 0
                  ? Math.max(0, layout.offsetYmm - layout.gapMm / 2)
                  : r === layout.rows
                    ? Math.min(layout.sheetHmm, layout.offsetYmm + layout.gridHmm + layout.gapMm / 2)
                    : layout.offsetYmm + r * layout.cardHmm + (r - 0.5) * layout.gapMm;
              const y = pageHpt - yMm * PT_PER_MM;
              page.drawLine({
                start: { x: xLeftPt, y },
                end: { x: xRightPt, y },
                thickness: 0.35,
                color: lineColor,
                dashArray: [3, 3],
              });
            }
          }
        }

        // Embed each card at exact physical mm box (PDF origin is bottom-left!)
        for (let i = 0; i < pageItems.length && i < slots.length; i++) {
          const item = pageItems[i];
          const slot = slots[i];
          const canvas = await renderCardCanvas(item.design, item.product, cardPxW, cardPxH);
          const blob = await canvasToBlob(canvas, exportFormat);
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const img =
            exportFormat === "jpeg" ? await pdfDoc.embedJpg(bytes) : await pdfDoc.embedPng(bytes);

          const xPt = slot.xMm * PT_PER_MM;
          const wPt = slot.wMm * PT_PER_MM;
          const hPt = slot.hMm * PT_PER_MM;
          const yPt = pageHpt - (slot.yMm + slot.hMm) * PT_PER_MM;

          page.drawImage(img, { x: xPt, y: yPt, width: wPt, height: hPt });
          done += 1;
          setExportState({
            active: true,
            label: `Sheet ${s + 1}/${sheets.length} · placed ${item.product.product_code}`,
            current: done,
            total: queue.length,
          });
        }

        if (showSheetFooter && layout.unusedBottomMm >= 5) {
          const codes = pageItems.map((it) => it.product.product_code).join(", ");
          page.drawText(
            `Sheet ${s + 1}/${sheets.length} · ${layout.cardWmm.toFixed(1)}x${layout.cardHmm.toFixed(1)}mm · Gap ${layout.gapMm}mm · ${codes}`.slice(0, 110),
            {
              x: Math.max(4, layout.offsetXmm) * PT_PER_MM,
              y: 2.5 * PT_PER_MM,
              size: 6.5,
              color: rgb(0.45, 0.48, 0.52),
            }
          );
        }
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tapsync-collage-${sheetPresetId}-${sheets.length}sheets-${queue.length}cards.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      recordExport(`PDF (${sheets.length} sheet${sheets.length === 1 ? "" : "s"})`);
      toast.success(`Downloaded ${sheets.length}-sheet PDF (${queue.length} cards · 100% scale)!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExportState({ active: false, label: "", current: 0, total: 0 });
    }
  }

  async function handleDownloadSheetImages(formatOverride?: "png" | "jpeg") {
    if (sheets.length === 0) {
      toast.error("Select at least one product first.");
      return;
    }
    const fmt = formatOverride ?? exportFormat;
    const ext = fmt === "jpeg" ? "jpg" : "png";
    setExportState({
      active: true,
      label: `Rendering ${sheets.length} sheet ${ext.toUpperCase()} image(s) at ${exportDpi} DPI...`,
      current: 0,
      total: sheets.length,
    });
    try {
      if (sheets.length === 1) {
        const canvas = await renderSheetCanvas(sheets[0], 0, 1, exportDpi);
        const blob = await canvasToBlob(canvas, fmt);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `tapsync-sheet-1-${sheetPresetId}-${exportDpi}dpi.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
        recordExport(`Sheet ${ext.toUpperCase()} (1 sheet)`);
        toast.success(`Downloaded sheet ${ext.toUpperCase()} (${canvas.width}×${canvas.height}px)`);
      } else {
        const zip = new JSZip();
        for (let s = 0; s < sheets.length; s++) {
          const canvas = await renderSheetCanvas(sheets[s], s, sheets.length, exportDpi);
          const blob = await canvasToBlob(canvas, fmt);
          zip.file(`sheet-${String(s + 1).padStart(2, "0")}-${sheetPresetId}-${exportDpi}dpi.${ext}`, blob);
          setExportState({
            active: true,
            label: `Rendered sheet ${s + 1}/${sheets.length}`,
            current: s + 1,
            total: sheets.length,
          });
        }
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `tapsync-collage-sheets-${sheets.length}-${ext}.zip`;
        a.click();
        URL.revokeObjectURL(url);
        recordExport(`${ext.toUpperCase()} ZIP (${sheets.length} sheets)`);
        toast.success(`Downloaded ZIP with ${sheets.length} high-res ${ext.toUpperCase()} sheets!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Image export failed");
    } finally {
      setExportState({ active: false, label: "", current: 0, total: 0 });
    }
  }

  async function handleDirectPrint() {
    if (sheets.length === 0) {
      toast.error("Select at least one product first.");
      return;
    }
    const win = window.open("", "_blank", "width=960,height=720");
    if (!win) {
      toast.error("Popup blocked — please allow popups or use Download PDF.");
      return;
    }
    win.document.write(
      `<html><body style="font-family:system-ui;padding:32px;text-align:center;">Preparing ${sheets.length} print sheet(s) at 100% scale…</body></html>`
    );

    setExportState({
      active: true,
      label: "Preparing sheets for direct print...",
      current: 0,
      total: sheets.length,
    });
    try {
      const dataUrls: string[] = [];
      for (let s = 0; s < sheets.length; s++) {
        const canvas = await renderSheetCanvas(sheets[s], s, sheets.length, 300);
        dataUrls.push(canvas.toDataURL("image/jpeg", 0.98));
        setExportState({
          active: true,
          label: `Prepared sheet ${s + 1}/${sheets.length}`,
          current: s + 1,
          total: sheets.length,
        });
      }

      const pagesHtml = dataUrls
        .map(
          (src, idx) =>
            `<div class="sheet"><img src="${src}" alt="Sheet ${idx + 1}" /></div>`
        )
        .join("");

      win.document.open();
      win.document.write(`<!doctype html>
<html>
<head>
  <title>TapSync Sheet Print (${sheets.length} sheets)</title>
  <style>
    @page { size: ${layout.sheetWmm}mm ${layout.sheetHmm}mm; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { background: #ffffff; }
    .sheet { width: ${layout.sheetWmm}mm; height: ${layout.sheetHmm}mm; page-break-after: always; overflow: hidden; }
    .sheet:last-child { page-break-after: auto; }
    .sheet img { display: block; width: ${layout.sheetWmm}mm; height: ${layout.sheetHmm}mm; }
  </style>
</head>
<body>
  ${pagesHtml}
  <script>
    window.onload = function() { setTimeout(function() { window.print(); }, 250); };
  </script>
</body>
</html>`);
      win.document.close();
      recordExport(`Direct Print (${sheets.length} sheet${sheets.length === 1 ? "" : "s"})`);
      toast.success("Print dialog opening — choose Scale: 100% (Actual Size)!");
    } catch (err) {
      win.close();
      toast.error(err instanceof Error ? err.message : "Print preparation failed");
    } finally {
      setExportState({ active: false, label: "", current: 0, total: 0 });
    }
  }

  function recordExport(formatLabel: string) {
    const entry: PrintExportLogEntry = {
      id: `${Date.now()}`,
      at: new Date().toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      }),
      formatLabel,
      sheetLabel: `${sheetPresetId.toUpperCase()} ${orientation}`,
      cardLabel: `${(layout.cardWmm / MM_PER_INCH).toFixed(1)}×${(layout.cardHmm / MM_PER_INCH).toFixed(1)} in`,
      items: selectedProducts.map((p) => {
        const d = getDesignForProduct(p);
        return { productId: p.id, code: p.product_code, designId: d.id, designName: d.name };
      }),
    };
    setExportLog((prev) => {
      const next = [entry, ...prev].slice(0, 10);
      try {
        localStorage.setItem(STORAGE_EXPORT_LOG_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }

  function restoreExportEntry(entry: PrintExportLogEntry) {
    const validIds = new Set(products.map((p) => p.id));
    const nextSel = new Set<string>();
    const nextAssign = { ...assignments };
    for (const item of entry.items) {
      if (validIds.has(item.productId)) {
        nextSel.add(item.productId);
        nextAssign[item.productId] = item.designId;
      }
    }
    setSelectedIds(nextSel);
    setAssignments(nextAssign);
    try {
      localStorage.setItem(STORAGE_ASSIGNMENTS_KEY, JSON.stringify(nextAssign));
    } catch {
      // Ignore quota errors
    }
    setCurrentSheetIdx(0);
    toast.success(`Restored ${nextSel.size} cards & exact designs from ${entry.at}!`);
  }

  function toggleProduct(id: string, visibleIdx: number, shiftKey: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const willCheck = !prev.has(id);
      if (shiftKey && lastClickedIdxRef.current !== null) {
        const start = Math.min(lastClickedIdxRef.current, visibleIdx);
        const end = Math.max(lastClickedIdxRef.current, visibleIdx);
        for (let i = start; i <= end; i++) {
          const item = visibleProducts[i];
          if (!item) continue;
          if (willCheck) next.add(item.id);
          else next.delete(item.id);
        }
      } else {
        if (willCheck) next.add(id);
        else next.delete(id);
      }
      return next;
    });
    lastClickedIdxRef.current = visibleIdx;
  }

  function selectAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const p of visibleProducts) next.add(p.id);
      return next;
    });
  }

  function clearAllSelected() {
    setSelectedIds(new Set());
  }

  const cardAspectRatio = `${layout.sheetWmm} / ${layout.sheetHmm}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Sheet Collage Print
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
              <Scissors className="h-3 w-3" /> Cut-Ready Auto Pack
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Select your cards, pick A4 / A3 / 12×18 sheet and card size (4×4, 5×5, custom) — automatically packs at 100% true scale with clean cut gaps and blank remaining space.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/designs"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground transition hover:bg-surface-muted"
          >
            <Sparkles className="h-3.5 w-3.5 text-accent" /> Stand Designs
          </Link>
          <Button
            variant="outline"
            disabled={exportState.active || sheets.length === 0}
            onClick={() => handleDownloadSheetImages("jpeg")}
          >
            {sheets.length > 1 ? <FileArchive className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {sheets.length > 1 ? `JPEG ZIP (${sheets.length})` : "Sheet JPEG"}
          </Button>
          <Button
            variant="outline"
            disabled={exportState.active || sheets.length === 0}
            onClick={() => handleDownloadSheetImages("png")}
          >
            {sheets.length > 1 ? <FileArchive className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {sheets.length > 1 ? `PNG ZIP (${sheets.length})` : "Sheet PNG"}
          </Button>
          <Button
            variant="outline"
            disabled={exportState.active || sheets.length === 0}
            onClick={handleDirectPrint}
          >
            <Printer className="h-4 w-4" /> Print Directly
          </Button>
          <Button
            variant="primary"
            disabled={exportState.active || sheets.length === 0}
            onClick={handleDownloadPdf}
          >
            <FileText className="h-4 w-4" /> Download PDF
          </Button>
        </div>
      </div>

      {/* Progress Banner */}
      {exportState.active && (
        <Card className="border-accent/40 bg-accent-soft p-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-foreground">
            <span>{exportState.label}</span>
            <span className="font-mono tabular-nums">
              {exportState.current}/{exportState.total}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
            <div
              className="h-full bg-accent transition-all duration-150"
              style={{
                width: `${Math.round((exportState.current / Math.max(1, exportState.total)) * 100)}%`,
              }}
            />
          </div>
        </Card>
      )}

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT: Sheet Setup & Product Selection */}
        <div className="space-y-4 xl:col-span-5">
          {/* Paper & Card Size */}
          <Card className="p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <LayoutGrid className="h-4 w-4 text-accent" /> Sheet &amp; Card Layout
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Paper / Sheet Size</Label>
                <Select
                  value={sheetPresetId}
                  onChange={(e) => {
                    setSheetPresetId(e.target.value);
                    setCurrentSheetIdx(0);
                  }}
                >
                  {SHEET_PRESETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.sublabel})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Orientation</Label>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-muted/40 p-0.5">
                  {(["portrait", "landscape"] as const).map((ori) => (
                    <button
                      key={ori}
                      type="button"
                      onClick={() => {
                        setOrientation(ori);
                        setCurrentSheetIdx(0);
                      }}
                      className={cn(
                        "cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors",
                        orientation === ori
                          ? "bg-foreground text-background shadow-sm"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      {ori}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {sheetPresetId === "custom" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Sheet Width (mm)</Label>
                  <Input
                    type="number"
                    min={50}
                    max={1000}
                    value={customSheetWmm}
                    onChange={(e) => setCustomSheetWmm(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Sheet Height (mm)</Label>
                  <Input
                    type="number"
                    min={50}
                    max={1000}
                    value={customSheetHmm}
                    onChange={(e) => setCustomSheetHmm(Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            {/* Quick Card Size Chips */}
            <div>
              <Label>Card Size (true physical size — never stretched)</Label>
              <div className="flex flex-wrap gap-1.5">
                {CARD_SIZE_PRESETS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCardPresetId(c.id);
                      setCurrentSheetIdx(0);
                    }}
                    className={cn(
                      "cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                      cardPresetId === c.id
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-border bg-surface text-foreground hover:bg-surface-muted"
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {cardPresetId === "custom" && (
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <Label>Width</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min={0.5}
                    value={customCardW}
                    onChange={(e) => setCustomCardW(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Height</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min={0.5}
                    value={customCardH}
                    onChange={(e) => setCustomCardH(Number(e.target.value))}
                  />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Select
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value as "in" | "mm")}
                  >
                    <option value="in">Inches (in)</option>
                    <option value="mm">Millimeters (mm)</option>
                  </Select>
                </div>
              </div>
            )}

            {/* Gap, Margin, Copies */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Gap (mm)</Label>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  max={15}
                  value={gapMm}
                  onChange={(e) => {
                    setGapMm(Math.max(0, Math.min(15, Number(e.target.value) || 0)));
                    setCurrentSheetIdx(0);
                  }}
                />
              </div>
              <div>
                <Label>Margin (mm)</Label>
                <Input
                  type="number"
                  step="0.5"
                  min={0}
                  max={25}
                  value={marginMm}
                  onChange={(e) => {
                    setMarginMm(Math.max(0, Math.min(25, Number(e.target.value) || 0)));
                    setCurrentSheetIdx(0);
                  }}
                />
              </div>
              <div>
                <Label>Copies / card</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={copiesPerProduct}
                  onChange={(e) => {
                    setCopiesPerProduct(Math.max(1, Math.min(50, Math.floor(Number(e.target.value) || 1))));
                    setCurrentSheetIdx(0);
                  }}
                />
              </div>
            </div>

            {/* Align, Format & DPI */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Align Grid</Label>
                <Select value={align} onChange={(e) => setAlign(e.target.value as GridAlign)}>
                  <option value="top-left">Top-Left (Save Paper)</option>
                  <option value="center">Center on Sheet</option>
                </Select>
              </div>
              <div>
                <Label>Format</Label>
                <Select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as "png" | "jpeg")}
                >
                  <option value="png">PNG (Crispest)</option>
                  <option value="jpeg">JPEG (Lighter)</option>
                </Select>
              </div>
              <div>
                <Label>Quality DPI</Label>
                <Select
                  value={String(exportDpi)}
                  onChange={(e) => setExportDpi(Number(e.target.value))}
                >
                  <option value="200">200 DPI (Fast)</option>
                  <option value="300">300 DPI (Print)</option>
                </Select>
              </div>
            </div>

            {/* Quick Cut & QR Options */}
            <div className="space-y-2.5 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-foreground">Cut guide lines</span>
                <Switch checked={showCutLines} onCheckedChange={setShowCutLines} label="Cut guide lines" />
              </div>
              {showCutLines && (
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border/70 bg-surface-muted/35 p-1">
                  <button
                    type="button"
                    onClick={() => setCutMode("edge")}
                    className={cn(
                      "cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
                      cutMode === "edge"
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    Exact Card Edge (True Size)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCutMode("gap")}
                    className={cn(
                      "cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
                      cutMode === "gap"
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted hover:text-foreground"
                    )}
                  >
                    Center of Gap
                  </button>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs text-foreground">Micro ID tag (camouflaged serial)</span>
                <Switch checked={showCodeTag} onCheckedChange={setShowCodeTag} label="Show product ID tag" />
              </div>
              {showCodeTag && (
                <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-border/70 bg-surface-muted/35 p-2.5">
                  <div>
                    <Label className="mb-1 text-[10px]">Tag Visibility</Label>
                    <Select
                      value={idTagStyle}
                      onChange={(e) => setIdTagStyle(e.target.value as IdTagStyle)}
                      className="h-7 text-[11px]"
                    >
                      {ID_TAG_STYLES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label className="mb-1 text-[10px]">Tag Position</Label>
                    <Select
                      value={idTagPosition}
                      onChange={(e) => setIdTagPosition(e.target.value as IdTagPosition)}
                      className="h-7 text-[11px]"
                    >
                      {ID_TAG_POSITIONS.map((pos) => (
                        <option key={pos.id} value={pos.id}>
                          {pos.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs text-foreground">Sheet footer note in blank margin</span>
                <Switch checked={showSheetFooter} onCheckedChange={setShowSheetFooter} label="Sheet footer" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-foreground">Include center QR logo (if uploaded)</span>
                <Switch checked={useProductLogo} onCheckedChange={setUseProductLogo} label="Center logo" />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <Label>QR Ink Color</Label>
                  <Select
                    value={qrColorMode}
                    onChange={(e) => setQrColorMode(e.target.value as "match" | "black")}
                  >
                    <option value="match">Match Artwork Color</option>
                    <option value="black">Pure Black (#000)</option>
                  </Select>
                </div>
                <div>
                  <Label>QR Box Padding ({innerPaddingPct}%)</Label>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    step={1}
                    value={innerPaddingPct}
                    onChange={(e) => setInnerPaddingPct(Number(e.target.value))}
                    className="mt-2 w-full accent-[var(--accent)]"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* Product Selector */}
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Select Cards ({selectedProducts.length}/{products.length})
                </h2>
                <p className="text-[11px] text-muted">
                  Uses designs assigned on Stand Designs page automatically.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="cursor-pointer rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:bg-surface-muted"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={clearAllSelected}
                  className="cursor-pointer rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted hover:text-foreground"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID or name..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <Select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="h-8 text-xs"
              >
                <option value="all">All Batches</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="text-muted shrink-0">Default design:</span>
                <Select
                  value={defaultDesignId}
                  onChange={(e) => setDefaultDesignId(e.target.value)}
                  className="h-7 text-[11px]"
                >
                  {STAND_DESIGNS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.platform === "google_review" ? "Google" : d.platform === "instagram" ? "Insta" : "WA"})
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <p className="text-[10px] text-muted">
              Tip: Hold <kbd className="rounded border border-border bg-surface-muted px-1 font-mono text-[9px]">Shift</kbd> + click to tick/untick a range.
            </p>

            {visibleProducts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted">
                No products found.{" "}
                <Link href="/batches" className="font-medium text-accent hover:underline">
                  Create a batch →
                </Link>
              </div>
            ) : (
              <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1 select-none">
                {visibleProducts.map((p, idx) => {
                  const checked = selectedIds.has(p.id);
                  const d = getDesignForProduct(p);
                  return (
                    <div
                      key={p.id}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border p-2 transition-colors",
                        checked
                          ? "border-accent/40 bg-accent-soft/45"
                          : "border-border bg-surface hover:bg-surface-muted/40"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {}}
                        onClick={(e) => toggleProduct(p.id, idx, e.shiftKey)}
                        className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                      />
                      <img
                        src={d.imagePath}
                        alt={d.name}
                        loading="lazy"
                        className="h-9 w-9 shrink-0 rounded-md border border-border object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-foreground">
                            {p.product_code}
                          </span>
                          <span className="truncate text-xs text-muted">{p.name}</span>
                        </div>
                        <select
                          value={assignments[p.id] || defaultDesignId}
                          onChange={(e) => persistAssignment(p.id, e.target.value)}
                          className="mt-0.5 max-w-full cursor-pointer rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] text-muted"
                        >
                          {STAND_DESIGNS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Last Exported History (remembers which cards & designs were printed) */}
          {exportLog.length > 0 && (
            <Card className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Last Exported ({exportLog.length})
                  </h2>
                  <p className="text-[11px] text-muted">
                    Saved automatically — never forget what was sent to print.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExportLog([]);
                    try {
                      localStorage.removeItem(STORAGE_EXPORT_LOG_KEY);
                    } catch {
                      // Ignore
                    }
                  }}
                  className="cursor-pointer text-[11px] font-medium text-muted hover:text-rose-500"
                >
                  Clear
                </button>
              </div>
              <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
                {exportLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-border bg-surface-muted/30 p-2.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-foreground">{entry.formatLabel}</span>
                        <span className="ml-1.5 text-[10px] text-muted">
                          {entry.cardLabel} · {entry.sheetLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => restoreExportEntry(entry)}
                        className="shrink-0 cursor-pointer rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent hover:opacity-90"
                      >
                        Re-select
                      </button>
                    </div>
                    <div className="text-[10px] text-muted">{entry.at} · {entry.items.length} card{entry.items.length === 1 ? "" : "s"}</div>
                    <div className="flex flex-wrap gap-1">
                      {entry.items.slice(0, 12).map((it) => (
                        <span
                          key={`${entry.id}-${it.productId}`}
                          className="rounded bg-surface px-1.5 py-0.5 font-mono text-[9.5px] text-foreground/85 border border-border/70"
                        >
                          {it.code}: {it.designName.split(" ").slice(0, 2).join(" ")}
                        </span>
                      ))}
                      {entry.items.length > 12 && (
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[9.5px] text-muted border border-border/70">
                          +{entry.items.length - 12} more
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT: Live Paper Sheet Preview */}
        <div className="space-y-3 xl:col-span-7">
          {/* Packing Stats Bar */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Card className="p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
                Cards / Sheet
              </div>
              <div className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">
                {layout.perSheet}
                <span className="ml-1.5 text-xs font-normal text-muted">
                  ({layout.cols}×{layout.rows})
                </span>
              </div>
            </Card>
            <Card className="p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
                Total Sheets
              </div>
              <div className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">
                {sheets.length}
                <span className="ml-1.5 text-xs font-normal text-muted">
                  for {queue.length} print{queue.length === 1 ? "" : "s"}
                </span>
              </div>
            </Card>
            <Card className="p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
                Gap / Margin
              </div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                {layout.gapMm}mm gap · {layout.marginMm}mm margin
              </div>
            </Card>
            <Card className="p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
                Blank Space Left
              </div>
              <div className="mt-0.5 text-xs font-semibold tabular-nums text-foreground">
                R: {Math.round(layout.unusedRightMm)}mm · B: {Math.round(layout.unusedBottomMm)}mm
              </div>
            </Card>
          </div>

          {/* Smart Fit Tips (1-click auto-fix!) */}
          {(layout.suggestedMarginMm !== null || layout.altPerSheet > layout.perSheet) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              <span>
                {layout.suggestedMarginMm !== null
                  ? `Setting margin to ${layout.suggestedMarginMm}mm fits ${layout.suggestedMarginPerSheet} cards per sheet instead of ${layout.perSheet}!`
                  : `Switching to ${orientation === "portrait" ? "Landscape" : "Portrait"} fits ${layout.altPerSheet} cards per sheet instead of ${layout.perSheet}!`}
              </span>
              <div className="flex gap-2">
                {layout.suggestedMarginMm !== null && (
                  <button
                    type="button"
                    onClick={() => setMarginMm(layout.suggestedMarginMm!)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                  >
                    <Maximize2 className="h-3 w-3" /> Fit {layout.suggestedMarginPerSheet} Cards
                  </button>
                )}
                {layout.altPerSheet > layout.perSheet && (
                  <button
                    type="button"
                    onClick={() => setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-600/40 bg-surface px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-surface-muted"
                  >
                    <RotateCw className="h-3 w-3" /> Rotate Sheet
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Paper Canvas Preview */}
          <Card className="p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-mono text-muted">
                {layout.sheetWmm.toFixed(0)} × {layout.sheetHmm.toFixed(0)} mm · Card{" "}
                {layout.cardWmm.toFixed(1)} × {layout.cardHmm.toFixed(1)} mm · Gap {layout.gapMm} mm
              </div>
              {sheets.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeSheetIdx <= 0}
                    onClick={() => setCurrentSheetIdx((i) => Math.max(0, i - 1))}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="min-w-[82px] text-center font-mono text-[11px] font-semibold">
                    Sheet {safeSheetIdx + 1} / {sheets.length}
                  </span>
                  <button
                    type="button"
                    disabled={safeSheetIdx >= sheets.length - 1}
                    onClick={() => setCurrentSheetIdx((i) => Math.min(sheets.length - 1, i + 1))}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-center rounded-2xl bg-surface-muted/70 p-4 sm:p-6">
              {layout.perSheet === 0 ? (
                <div className="py-16 text-center text-sm text-rose-500">
                  Card size ({layout.cardWmm.toFixed(1)}×{layout.cardHmm.toFixed(1)}mm) doesn&apos;t fit on this sheet with {layout.marginMm}mm margin. Reduce margin or card size.
                </div>
              ) : (
                <div
                  className="relative w-full max-w-[540px] overflow-hidden rounded-sm bg-white shadow-[0_18px_45px_-12px_rgba(0,0,0,0.35)] ring-1 ring-slate-200"
                  style={{ aspectRatio: cardAspectRatio }}
                >
                  {/* Margin boundary preview (visual guide only — never printed) */}
                  {layout.marginMm > 0 && (
                    <div
                      className="pointer-events-none absolute border border-dashed border-sky-300/60"
                      style={{
                        left: `${(layout.marginMm / layout.sheetWmm) * 100}%`,
                        top: `${(layout.marginMm / layout.sheetHmm) * 100}%`,
                        right: `${(layout.marginMm / layout.sheetWmm) * 100}%`,
                        bottom: `${(layout.marginMm / layout.sheetHmm) * 100}%`,
                      }}
                    />
                  )}

                  {/* Cut guide lines preview (exact card edge OR center of gap) */}
                  {showCutLines && cutMode === "edge" && (
                    <>
                      {Array.from(
                        new Set(
                          slots.flatMap((sl) => [
                            Number(sl.xMm.toFixed(2)),
                            Number((sl.xMm + sl.wMm).toFixed(2)),
                          ])
                        )
                      ).map((xMm) => (
                        <div
                          key={`ve-${xMm}`}
                          className="pointer-events-none absolute border-l border-dashed border-slate-400/80"
                          style={{
                            left: `${(xMm / layout.sheetWmm) * 100}%`,
                            top: `${(Math.max(0, layout.offsetYmm - 2) / layout.sheetHmm) * 100}%`,
                            height: `${(Math.min(layout.sheetHmm, layout.gridHmm + 4) / layout.sheetHmm) * 100}%`,
                          }}
                        />
                      ))}
                      {Array.from(
                        new Set(
                          slots.flatMap((sl) => [
                            Number(sl.yMm.toFixed(2)),
                            Number((sl.yMm + sl.hMm).toFixed(2)),
                          ])
                        )
                      ).map((yMm) => (
                        <div
                          key={`he-${yMm}`}
                          className="pointer-events-none absolute border-t border-dashed border-slate-400/80"
                          style={{
                            top: `${(yMm / layout.sheetHmm) * 100}%`,
                            left: `${(Math.max(0, layout.offsetXmm - 2) / layout.sheetWmm) * 100}%`,
                            width: `${(Math.min(layout.sheetWmm, layout.gridWmm + 4) / layout.sheetWmm) * 100}%`,
                          }}
                        />
                      ))}
                    </>
                  )}
                  {showCutLines &&
                    cutMode === "gap" &&
                    Array.from({ length: layout.cols + 1 }).map((_, c) => {
                      const xMm =
                        c === 0
                          ? Math.max(0, layout.offsetXmm - layout.gapMm / 2)
                          : c === layout.cols
                            ? Math.min(layout.sheetWmm, layout.offsetXmm + layout.gridWmm + layout.gapMm / 2)
                            : layout.offsetXmm + c * layout.cardWmm + (c - 0.5) * layout.gapMm;
                      return (
                        <div
                          key={`v-${c}`}
                          className="pointer-events-none absolute border-l border-dashed border-slate-300"
                          style={{
                            left: `${(xMm / layout.sheetWmm) * 100}%`,
                            top: `${(Math.max(0, layout.offsetYmm - 2) / layout.sheetHmm) * 100}%`,
                            height: `${(Math.min(layout.sheetHmm, layout.gridHmm + 4) / layout.sheetHmm) * 100}%`,
                          }}
                        />
                      );
                    })}
                  {showCutLines &&
                    cutMode === "gap" &&
                    Array.from({ length: layout.rows + 1 }).map((_, r) => {
                      const yMm =
                        r === 0
                          ? Math.max(0, layout.offsetYmm - layout.gapMm / 2)
                          : r === layout.rows
                            ? Math.min(layout.sheetHmm, layout.offsetYmm + layout.gridHmm + layout.gapMm / 2)
                            : layout.offsetYmm + r * layout.cardHmm + (r - 0.5) * layout.gapMm;
                      return (
                        <div
                          key={`h-${r}`}
                          className="pointer-events-none absolute border-t border-dashed border-slate-300"
                          style={{
                            top: `${(yMm / layout.sheetHmm) * 100}%`,
                            left: `${(Math.max(0, layout.offsetXmm - 2) / layout.sheetWmm) * 100}%`,
                            width: `${(Math.min(layout.sheetWmm, layout.gridWmm + 4) / layout.sheetWmm) * 100}%`,
                          }}
                        />
                      );
                    })}

                  {/* Placed Card Slots */}
                  {slots.map((slot, i) => {
                    const item = activeSheetItems[i];
                    const leftPct = (slot.xMm / layout.sheetWmm) * 100;
                    const topPct = (slot.yMm / layout.sheetHmm) * 100;
                    const wPct = (slot.wMm / layout.sheetWmm) * 100;
                    const hPct = (slot.hMm / layout.sheetHmm) * 100;

                    if (!item) {
                      return (
                        <div
                          key={`empty-${i}`}
                          className="absolute flex items-center justify-center border border-dashed border-slate-300/80 bg-slate-50/70 text-[10px] font-medium text-slate-400"
                          style={{ left: `${leftPct}%`, top: `${topPct}%`, width: `${wPct}%`, height: `${hPct}%` }}
                        >
                          Empty Slot
                        </div>
                      );
                    }

                    const d = item.design;
                    const box = d.qrBox;
                    const padFrac = innerPaddingPct / 100;
                    const innerSideFrac = Math.min(box.width, box.height) * (1 - padFrac * 2);
                    const qrLeft = (box.x + (box.width - innerSideFrac) / 2) * 100;
                    const qrTop = (box.y + (box.height - innerSideFrac) / 2) * 100;
                    const qrSize = innerSideFrac * 100;
                    const qrSrc = slotQrUrls[item.product.id];

                    return (
                      <div
                        key={item.key}
                        className="absolute overflow-hidden bg-white ring-1 ring-slate-200/80"
                        style={{ left: `${leftPct}%`, top: `${topPct}%`, width: `${wPct}%`, height: `${hPct}%` }}
                        title={`${item.product.product_code} · ${item.product.name} (${d.name})`}
                      >
                        <img
                          src={d.imagePath}
                          alt={d.name}
                          className="h-full w-full object-contain"
                        />
                        {!d.tapOnly && qrSrc && (
                          <img
                            src={qrSrc}
                            alt={item.product.product_code}
                            className="pointer-events-none absolute bg-white"
                            style={{
                              left: `${qrLeft}%`,
                              top: `${qrTop}%`,
                              width: `${qrSize}%`,
                              height: `${qrSize}%`,
                            }}
                          />
                        )}
                        {showCodeTag && (
                          <span
                            className={cn(
                              "pointer-events-none absolute font-mono text-[5.5px] font-semibold leading-none tracking-tight sm:text-[6.5px]",
                              idTagPosition === "edge"
                                ? "right-[1.2%] bottom-[4.5%]"
                                : idTagPosition === "top-right"
                                  ? "top-[1.6%] right-[2%]"
                                  : idTagPosition === "bottom-center"
                                    ? "bottom-[0.8%] left-1/2 -translate-x-1/2"
                                    : "right-[1.8%] bottom-[0.8%]"
                            )}
                            style={{
                              writingMode: idTagPosition === "edge" ? "vertical-rl" : undefined,
                              transform: idTagPosition === "edge" ? "rotate(180deg)" : undefined,
                              color:
                                d.id.includes("noir") ||
                                d.id.includes("peacock") ||
                                d.id === "maroon-arch" ||
                                d.id === "insta-neon-lens"
                                  ? "#f1f5f9"
                                  : d.matchedQrColor,
                              opacity: idTagStyle === "faint" ? 0.38 : idTagStyle === "clear" ? 0.82 : 0.55,
                            }}
                          >
                            {item.product.product_code}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* Remaining Blank Space Indicator (preview only — prints completely white!) */}
                  {layout.unusedBottomMm >= 18 && align === "top-left" && (
                    <div
                      className="pointer-events-none absolute flex items-center justify-center text-[10px] font-medium text-slate-400/80"
                      style={{
                        left: 0,
                        right: 0,
                        top: `${((layout.offsetYmm + layout.gridHmm) / layout.sheetHmm) * 100}%`,
                        bottom: 0,
                      }}
                    >
                      Blank remaining space ({Math.round(layout.unusedBottomMm)}mm — prints clean white)
                    </div>
                  )}
                </div>
              )}
            </div>

            <p className="mt-3 text-center text-[11px] text-muted">
              Print tip: In your printer dialog always select <strong className="text-foreground">Scale: 100% / Actual Size</strong> (turn off &ldquo;Fit to Page&rdquo;) so 4×4 or 5×5 cards come out exact physical inches.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
