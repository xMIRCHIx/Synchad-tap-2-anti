"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Sparkles,  Upload,
  Download,
  FileArchive,
  FileText,
  Save,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Move,
  Printer,
  Check,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  RotateCcw,
} from "lucide-react";
import JSZip from "jszip";
import { PDFDocument, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { toast } from "sonner";
import { STAND_DESIGNS } from "@/lib/stand-designs";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  Button,
  Card,
  Input,
  Label,
  Select,
  Switch,
} from "@/components/ui/primitives";
import {
  deletePrintTemplateAction,
  savePrintTemplateAction,
} from "@/lib/actions";
import { buildQrLink, unitToPixels } from "@/lib/utils";
import type {
  Batch,
  PrintLabelConfig,
  PrintQrBox,
  PrintTemplate,
  Product,
} from "@/types/database";

const DEFAULT_QR_BOX: PrintQrBox = {
  x: 0.3,
  y: 0.32,
  size: 0.4,
  padding: 0.04,
  borderRadius: 0.05,
  backgroundColor: "#ffffff",
  showBackground: true,
};

const DEFAULT_LABEL: PrintLabelConfig = {
  showProductCode: true,
  showCustomerName: false,
  y: 0.78,
  fontSize: 34,
  color: "#0f172a",
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load artwork image"));
    img.src = src;
  });
}

function unitToPoints(value: number, unit: "in" | "mm" | "cm"): number {
  if (unit === "in") return value * 72;
  if (unit === "cm") return (value / 2.54) * 72;
  return (value / 25.4) * 72;
}

export function PrintStudioClient({
  products,
  batches,
  templates: initialTemplates,
  baseUrl,
}: {
  products: Product[];
  batches: Pick<Batch, "id" | "name">[];
  templates: PrintTemplate[];
  baseUrl: string;
}) {
  const searchParams = useSearchParams();
  const initialBatch = searchParams.get("batch") || "all";
  const initialIdsParam = searchParams.get("ids");

  const [templates, setTemplates] = React.useState<PrintTemplate[]>(initialTemplates);
  const [activeTemplateId, setActiveTemplateId] = React.useState<string>("");
  const [templateName, setTemplateName] = React.useState("5×5 Acrylic Stand");
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [imagePath, setImagePath] = React.useState<string>("");
  const [widthValue, setWidthValue] = React.useState(5);
  const [heightValue, setHeightValue] = React.useState(5);
  const [unit, setUnit] = React.useState<"in" | "mm" | "cm">("in");
  const [dpi, setDpi] = React.useState(300);
  const [qrBox, setQrBox] = React.useState<PrintQrBox>(DEFAULT_QR_BOX);
  const [labelConfig, setLabelConfig] = React.useState<PrintLabelConfig>(DEFAULT_LABEL);
  const [addCropMarks, setAddCropMarks] = React.useState(true);
  const [qrColor, setQrColor] = React.useState("#0f172a");

  // Selection state
  const [batchFilter, setBatchFilter] = React.useState(initialBatch);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => {
    if (initialIdsParam) {
      return new Set(initialIdsParam.split(",").filter(Boolean));
    }
    if (initialBatch !== "all") {
      return new Set(products.filter((p) => p.batch_id === initialBatch).map((p) => p.id));
    }
    return new Set(products.slice(0, Math.min(10, products.length)).map((p) => p.id));
  });
  const [previewIndex, setPreviewIndex] = React.useState(0);
  const [previewQrDataUrl, setPreviewQrDataUrl] = React.useState<string>("");
  const [uploading, setUploading] = React.useState(false);
  const [savingTemplate, setSavingTemplate] = React.useState(false);
  const [exportProgress, setExportProgress] = React.useState<{
    active: boolean;
    label: string;
    current: number;
    total: number;
  }>({ active: false, label: "", current: 0, total: 0 });

  const stageRef = React.useRef<HTMLDivElement>(null);
  const dragStateRef = React.useRef<{
    mode: "move" | "resize";
    startX: number;
    startY: number;
    initialBox: PrintQrBox;
  } | null>(null);

  const visibleProducts = React.useMemo(() => {
    if (batchFilter === "all") return products;
    return products.filter((p) => p.batch_id === batchFilter);
  }, [products, batchFilter]);

  const selectedProducts = React.useMemo(
    () => products.filter((p) => selectedIds.has(p.id)),
    [products, selectedIds]
  );

  const currentPreviewProduct =
    selectedProducts[previewIndex % Math.max(1, selectedProducts.length)] ??
    visibleProducts[0] ??
    null;

  // Generate crisp preview QR data URL for current item
  React.useEffect(() => {
    let active = true;
    const url = currentPreviewProduct
      ? buildQrLink(currentPreviewProduct.qr_short_code, baseUrl)
      : `${baseUrl}/q/sample1`;
    QRCode.toDataURL(url, {
      width: 512,
      margin: 1,
      errorCorrectionLevel: "H",
      color: {
        dark: qrColor,
        light: "#00000000",
      },
    }).then((dataUrl) => {
      if (active) setPreviewQrDataUrl(dataUrl);
    });
    return () => {
      active = false;
    };
  }, [currentPreviewProduct, baseUrl, qrColor]);

  // Pointer drag / resize handlers for QR overlay
  React.useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      const state = dragStateRef.current;
      const stage = stageRef.current;
      if (!state || !stage) return;
      const rect = stage.getBoundingClientRect();
      const dx = (e.clientX - state.startX) / rect.width;
      const dy = (e.clientY - state.startY) / rect.height;

      if (state.mode === "move") {
        setQrBox({
          ...state.initialBox,
          x: Math.max(0, Math.min(1 - state.initialBox.size, state.initialBox.x + dx)),
          y: Math.max(
            0,
            Math.min(
              1 - state.initialBox.size * (rect.width / rect.height),
              state.initialBox.y + dy
            )
          ),
        });
      } else {
        const nextSize = Math.max(0.12, Math.min(0.85, state.initialBox.size + dx));
        setQrBox({
          ...state.initialBox,
          size: Math.min(nextSize, 1 - state.initialBox.x),
        });
      }
    }
    function onPointerUp() {
      dragStateRef.current = null;
    }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  function startDrag(e: React.PointerEvent, mode: "move" | "resize") {
    e.stopPropagation();
    e.preventDefault();
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initialBox: { ...qrBox },
    };
  }

  function handleSelectBatch(nextBatch: string) {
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

  function loadTemplate(tpl: PrintTemplate) {
    const supabase = createSupabaseBrowserClient();
    const { data } = supabase.storage.from("print-templates").getPublicUrl(tpl.image_path);
    setActiveTemplateId(tpl.id);
    setTemplateName(tpl.name);
    setImagePath(tpl.image_path);
    setImageUrl(data.publicUrl);
    setWidthValue(Number(tpl.width_value));
    setHeightValue(Number(tpl.height_value));
    setUnit(tpl.unit);
    setDpi(tpl.dpi);
    setQrBox({ ...DEFAULT_QR_BOX, ...tpl.qr_box });
    setLabelConfig({ ...DEFAULT_LABEL, ...tpl.label_config });
    toast.success(`Loaded template "${tpl.name}"`);
  }

  async function handleArtworkUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      toast.error("Template artwork must be under 20MB");
      return;
    }

    // Immediate local preview
    const localUrl = URL.createObjectURL(file);
    setImageUrl(localUrl);
    setActiveTemplateId("");

    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.name.split(".").pop() || "png";
      const path = `templates/${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("print-templates")
        .upload(path, file, { upsert: true });

      if (error) {
        toast.warning(
          `Preview loaded locally (storage upload needs SQL migration first): ${error.message}`
        );
        return;
      }

      const { data } = supabase.storage.from("print-templates").getPublicUrl(path);
      setImagePath(path);
      setImageUrl(data.publicUrl);
      toast.success("Design uploaded to Print Studio");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveTemplate() {
    if (!imagePath) {
      toast.error("Upload a design template first");
      return;
    }
    setSavingTemplate(true);
    const res = await savePrintTemplateAction({
      id: activeTemplateId || undefined,
      name: templateName || "Custom Template",
      image_path: imagePath,
      width_value: widthValue,
      height_value: heightValue,
      unit,
      dpi,
      qr_box: qrBox,
      label_config: labelConfig,
    });
    setSavingTemplate(false);
    if (res.error || !res.data) {
      toast.error(res.error || "Failed to save template");
      return;
    }
    const saved = res.data as PrintTemplate;
    setActiveTemplateId(saved.id);
    setTemplates((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      return exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev];
    });
    toast.success(`Template "${saved.name}" saved`);
  }

  async function handleDeleteTemplate(id: string) {
    if (!window.confirm("Delete this saved template?")) return;
    const res = await deletePrintTemplateAction(id);
    if (res.error) toast.error(res.error);
    else {
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      if (activeTemplateId === id) {
        setActiveTemplateId("");
        setImageUrl(null);
        setImagePath("");
      }
      toast.success("Template deleted");
    }
  }

  const outWidthPx = unitToPixels(widthValue, unit, dpi);
  const outHeightPx = unitToPixels(heightValue, unit, dpi);

  async function renderProductCanvas(
    product: Product,
    bgImage: HTMLImageElement | null
  ): Promise<HTMLCanvasElement> {
    const canvas = document.createElement("canvas");
    canvas.width = outWidthPx;
    canvas.height = outHeightPx;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    if (bgImage) {
      // Cover-fit artwork onto canvas
      const imgAspect = bgImage.width / bgImage.height;
      const canvasAspect = outWidthPx / outHeightPx;
      let sx = 0,
        sy = 0,
        sw = bgImage.width,
        sh = bgImage.height;
      if (imgAspect > canvasAspect) {
        sw = bgImage.height * canvasAspect;
        sx = (bgImage.width - sw) / 2;
      } else {
        sh = bgImage.width / canvasAspect;
        sy = (bgImage.height - sh) / 2;
      }
      ctx.drawImage(bgImage, sx, sy, sw, sh, 0, 0, outWidthPx, outHeightPx);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outWidthPx, outHeightPx);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = Math.max(2, outWidthPx * 0.004);
      ctx.strokeRect(0, 0, outWidthPx, outHeightPx);
    }

    const boxX = qrBox.x * outWidthPx;
    const boxY = qrBox.y * outHeightPx;
    const boxSize = qrBox.size * outWidthPx;
    const pad = qrBox.padding * boxSize;
    const radius = qrBox.borderRadius * boxSize;

    if (qrBox.showBackground) {
      ctx.save();
      drawRoundedRect(ctx, boxX, boxY, boxSize, boxSize, radius);
      ctx.fillStyle = qrBox.backgroundColor;
      ctx.fill();
      ctx.restore();
    }

    const qrCanvas = document.createElement("canvas");
    const qrDrawSize = Math.max(100, Math.round(boxSize - pad * 2));
    await QRCode.toCanvas(qrCanvas, buildQrLink(product.qr_short_code, baseUrl), {
      width: qrDrawSize,
      margin: 0,
      errorCorrectionLevel: "H",
      color: {
        dark: qrColor,
        light: qrBox.showBackground ? qrBox.backgroundColor : "#00000000",
      },
    });
    ctx.drawImage(qrCanvas, boxX + pad, boxY + pad, qrDrawSize, qrDrawSize);

    // Optional dynamic label
    const parts: string[] = [];
    if (labelConfig.showProductCode) parts.push(product.product_code);
    if (labelConfig.showCustomerName) {
      const cname = product.customers?.business_name || product.customers?.name;
      if (cname) parts.push(cname);
    }
    if (parts.length > 0) {
      const scale = outWidthPx / 1500;
      const fontSize = Math.max(14, Math.round(labelConfig.fontSize * scale));
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = labelConfig.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(parts.join("  ·  "), outWidthPx / 2, labelConfig.y * outHeightPx);
    }

    return canvas;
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

  async function handleExportSinglePng() {
    if (!currentPreviewProduct) {
      toast.error("Select at least one product");
      return;
    }
    setExportProgress({
      active: true,
      label: "Rendering 300 DPI PNG...",
      current: 1,
      total: 1,
    });
    try {
      const bg = imageUrl ? await loadImage(imageUrl) : null;
      const canvas = await renderProductCanvas(currentPreviewProduct, bg);
      const blob = await canvasToBlob(canvas);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${currentPreviewProduct.product_code}-${widthValue}x${heightValue}${unit}.png`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${currentPreviewProduct.product_code} (${outWidthPx}×${outHeightPx}px)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExportProgress({ active: false, label: "", current: 0, total: 0 });
    }
  }

  async function handleExportZip() {
    if (selectedProducts.length === 0) {
      toast.error("Select at least one product to export");
      return;
    }
    setExportProgress({
      active: true,
      label: "Generating print-quality PNGs...",
      current: 0,
      total: selectedProducts.length,
    });
    try {
      const bg = imageUrl ? await loadImage(imageUrl) : null;
      const zip = new JSZip();

      for (let i = 0; i < selectedProducts.length; i++) {
        const p = selectedProducts[i];
        const canvas = await renderProductCanvas(p, bg);
        const blob = await canvasToBlob(canvas);
        const safeName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32);
        zip.file(`${p.product_code}-${safeName}.png`, blob);
        setExportProgress({
          active: true,
          label: `Rendered ${p.product_code}`,
          current: i + 1,
          total: selectedProducts.length,
        });
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tapsync-print-${selectedProducts.length}-designs-${dpi}dpi.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ZIP with ${selectedProducts.length} print-ready designs!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk ZIP export failed");
    } finally {
      setExportProgress({ active: false, label: "", current: 0, total: 0 });
    }
  }

  async function handleExportMultiPagePdf() {
    if (selectedProducts.length === 0) {
      toast.error("Select at least one product to export");
      return;
    }
    setExportProgress({
      active: true,
      label: "Building multi-page print PDF...",
      current: 0,
      total: selectedProducts.length,
    });
    try {
      const bg = imageUrl ? await loadImage(imageUrl) : null;
      const pdfDoc = await PDFDocument.create();
      const bleedPt = addCropMarks ? 18 : 0; // 0.25 in margin for crop marks
      const artW = unitToPoints(widthValue, unit);
      const artH = unitToPoints(heightValue, unit);
      const pageW = artW + bleedPt * 2;
      const pageH = artH + bleedPt * 2;

      for (let i = 0; i < selectedProducts.length; i++) {
        const p = selectedProducts[i];
        const canvas = await renderProductCanvas(p, bg);
        const blob = await canvasToBlob(canvas);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const img = await pdfDoc.embedPng(bytes);

        const page = pdfDoc.addPage([pageW, pageH]);
        page.drawImage(img, { x: bleedPt, y: bleedPt, width: artW, height: artH });

        if (addCropMarks) {
          const markLen = 10;
          const color = rgb(0.25, 0.25, 0.25);
          // Bottom-left
          page.drawLine({ start: { x: 2, y: bleedPt }, end: { x: bleedPt - 3, y: bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: bleedPt, y: 2 }, end: { x: bleedPt, y: bleedPt - 3 }, thickness: 0.5, color });
          // Bottom-right
          page.drawLine({ start: { x: pageW - bleedPt + 3, y: bleedPt }, end: { x: pageW - 2, y: bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: pageW - bleedPt, y: 2 }, end: { x: pageW - bleedPt, y: bleedPt - 3 }, thickness: 0.5, color });
          // Top-left
          page.drawLine({ start: { x: 2, y: pageH - bleedPt }, end: { x: bleedPt - 3, y: pageH - bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: bleedPt, y: pageH - bleedPt + 3 }, end: { x: bleedPt, y: pageH - 2 }, thickness: 0.5, color });
          // Top-right
          page.drawLine({ start: { x: pageW - bleedPt + 3, y: pageH - bleedPt }, end: { x: pageW - 2, y: pageH - bleedPt }, thickness: 0.5, color });
          page.drawLine({ start: { x: pageW - bleedPt, y: pageH - bleedPt + 3 }, end: { x: pageW - bleedPt, y: pageH - 2 }, thickness: 0.5, color });
          // Tiny page info
          page.drawText(`${p.product_code} (${i + 1}/${selectedProducts.length})`, {
            x: bleedPt,
            y: Math.max(4, bleedPt - markLen - 2),
            size: 6,
            color: rgb(0.45, 0.45, 0.45),
          });
        }

        setExportProgress({
          active: true,
          label: `Added page ${i + 1} (${p.product_code})`,
          current: i + 1,
          total: selectedProducts.length,
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tapsync-print-${selectedProducts.length}-pages-${widthValue}x${heightValue}${unit}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${selectedProducts.length}-page print-ready PDF!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExportProgress({ active: false, label: "", current: 0, total: 0 });
    }
  }

  const aspectRatio = `${Math.max(0.2, widthValue)} / ${Math.max(0.2, heightValue)}`;
  const qrHeightPct = qrBox.size * (widthValue / Math.max(0.1, heightValue)) * 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Print Studio
          </h1>
          <p className="mt-1 text-sm text-muted">
            Upload your acrylic stand or card design, drag to place the QR code, and export all unique designs at {dpi} DPI ({outWidthPx}×{outHeightPx}px).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/designs"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft px-3 text-xs font-semibold text-accent hover:opacity-90"
          >
            <Sparkles className="h-3.5 w-3.5" /> {STAND_DESIGNS.length} Ready Designs
          </Link>
          <Button
            variant="outline"
            disabled={exportProgress.active || !currentPreviewProduct}
            onClick={handleExportSinglePng}
          >
            <Download className="h-4 w-4" /> Single PNG
          </Button>
          <Button
            variant="outline"
            disabled={exportProgress.active || selectedProducts.length === 0}
            onClick={handleExportZip}
          >
            <FileArchive className="h-4 w-4" /> Export ZIP ({selectedProducts.length})
          </Button>
          <Button
            variant="primary"
            disabled={exportProgress.active || selectedProducts.length === 0}
            onClick={handleExportMultiPagePdf}
          >
            <FileText className="h-4 w-4" /> Export PDF ({selectedProducts.length})
          </Button>
        </div>
      </div>

      {/* Export progress bar */}
      {exportProgress.active && (
        <Card className="p-4 border-accent/40 bg-accent-soft/40">
          <div className="flex items-center justify-between text-xs font-medium text-foreground">
            <span>{exportProgress.label}</span>
            <span className="font-mono">
              {exportProgress.current}/{exportProgress.total}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-accent transition-all duration-150"
              style={{
                width: `${
                  exportProgress.total > 0
                    ? Math.round((exportProgress.current / exportProgress.total) * 100)
                    : 10
                }%`,
              }}
            />
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Saved Templates + Controls */}
        <div className="space-y-4 xl:col-span-4">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">1. Artwork Template</h2>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-accent-ink hover:bg-accent-hover">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload Design"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleArtworkUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <Label htmlFor="tpl-name">Template name</Label>
              <Input
                id="tpl-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., 5x5 Acrylic Google Stand"
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <Label>Width</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0.5"
                  value={widthValue}
                  onChange={(e) => setWidthValue(Number(e.target.value) || 5)}
                />
              </div>
              <div>
                <Label>Height</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0.5"
                  value={heightValue}
                  onChange={(e) => setHeightValue(Number(e.target.value) || 5)}
                />
              </div>
              <div>
                <Label>Unit</Label>
                <Select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as "in" | "mm" | "cm")}
                >
                  <option value="in">in</option>
                  <option value="cm">cm</option>
                  <option value="mm">mm</option>
                </Select>
              </div>
              <div>
                <Label>DPI</Label>
                <Select value={String(dpi)} onChange={(e) => setDpi(Number(e.target.value))}>
                  <option value="150">150</option>
                  <option value="300">300</option>
                  <option value="450">450</option>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted bg-surface-muted/50 rounded-lg px-3 py-2 font-mono">
              <span>Output Resolution</span>
              <span className="font-semibold text-foreground">
                {outWidthPx} × {outHeightPx} px
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              loading={savingTemplate}
              onClick={handleSaveTemplate}
            >
              <Save className="h-3.5 w-3.5" /> Save Reusable Template
            </Button>

            {templates.length > 0 && (
              <div className="space-y-1.5 border-t border-border pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Saved Templates
                </div>
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                      activeTemplateId === tpl.id
                        ? "border-accent bg-accent-soft/60"
                        : "border-border hover:bg-surface-muted/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadTemplate(tpl)}
                      className="flex-1 cursor-pointer truncate text-left font-medium text-foreground"
                    >
                      {tpl.name}
                      <span className="ml-1.5 font-mono text-[10px] text-muted">
                        {tpl.width_value}×{tpl.height_value}
                        {tpl.unit}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="cursor-pointer text-muted hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* QR Placement & Label Controls */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-foreground">2. QR &amp; Label Style</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>QR Size ({Math.round(qrBox.size * 100)}%)</Label>
                <input
                  type="range"
                  min={0.12}
                  max={0.85}
                  step={0.01}
                  value={qrBox.size}
                  onChange={(e) => setQrBox((b) => ({ ...b, size: Number(e.target.value) }))}
                  className="w-full accent-accent"
                />
              </div>
              <div>
                <Label>QR Color</Label>
                <div className="flex h-8 items-center gap-2 rounded-lg border border-border px-2">
                  <input
                    type="color"
                    value={qrColor}
                    onChange={(e) => setQrColor(e.target.value)}
                    className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-[11px]">{qrColor}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">White rounded backing behind QR</span>
              <Switch
                checked={qrBox.showBackground}
                onCheckedChange={(v) => setQrBox((b) => ({ ...b, showBackground: v }))}
              />
            </div>

            {qrBox.showBackground && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Padding ({Math.round(qrBox.padding * 100)}%)</Label>
                  <input
                    type="range"
                    min={0}
                    max={0.12}
                    step={0.005}
                    value={qrBox.padding}
                    onChange={(e) =>
                      setQrBox((b) => ({ ...b, padding: Number(e.target.value) }))
                    }
                    className="w-full accent-accent"
                  />
                </div>
                <div>
                  <Label>Backing BG</Label>
                  <div className="flex h-8 items-center gap-2 rounded-lg border border-border px-2">
                    <input
                      type="color"
                      value={qrBox.backgroundColor}
                      onChange={(e) =>
                        setQrBox((b) => ({ ...b, backgroundColor: e.target.value }))
                      }
                      className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-[11px]">{qrBox.backgroundColor}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="border-t border-border pt-3 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Show Product ID (e.g. TS-0001)</span>
                <Switch
                  checked={labelConfig.showProductCode}
                  onCheckedChange={(v) =>
                    setLabelConfig((l) => ({ ...l, showProductCode: v }))
                  }
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Show Customer Name</span>
                <Switch
                  checked={labelConfig.showCustomerName}
                  onCheckedChange={(v) =>
                    setLabelConfig((l) => ({ ...l, showCustomerName: v }))
                  }
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Include PDF crop marks</span>
                <Switch checked={addCropMarks} onCheckedChange={setAddCropMarks} />
              </div>

              {(labelConfig.showProductCode || labelConfig.showCustomerName) && (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label>Y Pos</Label>
                    <input
                      type="range"
                      min={0.05}
                      max={0.95}
                      step={0.01}
                      value={labelConfig.y}
                      onChange={(e) =>
                        setLabelConfig((l) => ({ ...l, y: Number(e.target.value) }))
                      }
                      className="mt-2 w-full accent-accent"
                    />
                  </div>
                  <div>
                    <Label>Size</Label>
                    <Input
                      type="number"
                      min={14}
                      max={120}
                      value={labelConfig.fontSize}
                      onChange={(e) =>
                        setLabelConfig((l) => ({ ...l, fontSize: Number(e.target.value) || 32 }))
                      }
                    />
                  </div>
                  <div>
                    <Label>Color</Label>
                    <div className="flex h-9 items-center gap-1 rounded-lg border border-border px-2">
                      <input
                        type="color"
                        value={labelConfig.color}
                        onChange={(e) =>
                          setLabelConfig((l) => ({ ...l, color: e.target.value }))
                        }
                        className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Center: Interactive Live Canvas */}
        <Card className="flex flex-col p-5 xl:col-span-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Move className="h-4 w-4 text-accent" /> Drag &amp; Resize QR Position
              </h2>
              <p className="text-[11px] text-muted">
                Drag QR box to move · Drag teal corner handle to resize
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[11px]"
                title="Center horizontally"
                onClick={() => {
                  setQrBox((b) => ({ ...b, x: (1 - b.size) / 2 }));
                  toast.success("Centered horizontally");
                }}
              >
                <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" /> H
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[11px]"
                title="Center vertically"
                onClick={() => {
                  const qrH = qrBox.size * (widthValue / Math.max(0.1, heightValue));
                  setQrBox((b) => ({ ...b, y: Math.max(0, (1 - qrH) / 2) }));
                  toast.success("Centered vertically");
                }}
              >
                <AlignVerticalJustifyCenter className="h-3.5 w-3.5" /> V
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="h-7 w-7"
                title="Reset QR position"
                onClick={() => setQrBox(DEFAULT_QR_BOX)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
              {selectedProducts.length > 0 && (
                <>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={() =>
                      setPreviewIndex(
                        (i) => (i - 1 + selectedProducts.length) % selectedProducts.length
                      )
                    }
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <span className="font-mono text-[11px] text-muted min-w-[40px] text-center">
                    {(previewIndex % selectedProducts.length) + 1}/{selectedProducts.length}
                  </span>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={() =>
                      setPreviewIndex((i) => (i + 1) % selectedProducts.length)
                    }
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-border bg-surface-muted/40 p-5">
            <div
              ref={stageRef}
              className="relative w-full max-w-[430px] overflow-hidden rounded-lg border border-border bg-white shadow-lg select-none"
              style={{ aspectRatio }}
            >
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="Print template artwork"
                  draggable={false}
                  className="h-full w-full object-cover pointer-events-none"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center p-6 text-slate-400">
                  <Printer className="h-8 w-8 opacity-40" />
                  <p className="text-xs font-medium text-slate-500">
                    Upload your stand or card design on the left
                  </p>
                  <p className="text-[11px]">
                    ({widthValue}×{heightValue}
                    {unit} @ {dpi} DPI)
                  </p>
                </div>
              )}

              {/* Center crosshair snap guides */}
              <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-px border-l border-dashed border-accent/25" />
              <div className="pointer-events-none absolute right-0 left-0 top-1/2 -translate-y-px border-t border-dashed border-accent/25" />

              {/* Draggable QR Overlay */}
              <div
                onPointerDown={(e) => startDrag(e, "move")}
                className="absolute cursor-move ring-2 ring-accent/80 hover:ring-accent"
                style={{
                  left: `${qrBox.x * 100}%`,
                  top: `${qrBox.y * 100}%`,
                  width: `${qrBox.size * 100}%`,
                  height: `${qrHeightPct}%`,
                  backgroundColor: qrBox.showBackground ? qrBox.backgroundColor : "transparent",
                  borderRadius: `${qrBox.borderRadius * 100}%`,
                  padding: `${qrBox.padding * 100}%`,
                }}
              >
                {previewQrDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewQrDataUrl}
                    alt="QR preview"
                    draggable={false}
                    className="h-full w-full object-contain pointer-events-none"
                  />
                )}
                {/* Resize corner handle */}
                <div
                  onPointerDown={(e) => startDrag(e, "resize")}
                  title="Drag to resize QR"
                  className="absolute -right-2 -bottom-2 h-4 w-4 cursor-nwse-resize rounded-full border-2 border-white bg-accent shadow-md"
                />
              </div>

              {/* Dynamic label preview */}
              {currentPreviewProduct &&
                (labelConfig.showProductCode || labelConfig.showCustomerName) && (
                  <div
                    className="pointer-events-none absolute right-0 left-0 -translate-y-1/2 text-center font-semibold tracking-wide"
                    style={{
                      top: `${labelConfig.y * 100}%`,
                      color: labelConfig.color,
                      fontSize: `${Math.max(9, labelConfig.fontSize * 0.28)}px`,
                    }}
                  >
                    {[
                      labelConfig.showProductCode ? currentPreviewProduct.product_code : null,
                      labelConfig.showCustomerName
                        ? currentPreviewProduct.customers?.business_name ||
                          currentPreviewProduct.customers?.name
                        : null,
                    ]
                      .filter(Boolean)
                      .join("  ·  ")}
                  </div>
                )}
            </div>
          </div>

          {currentPreviewProduct && (
            <div className="mt-3 flex items-center justify-between text-xs text-muted">
              <span>
                Previewing:{" "}
                <strong className="font-mono text-foreground">
                  {currentPreviewProduct.product_code}
                </strong>{" "}
                — {currentPreviewProduct.name}
              </span>
              <span className="font-mono text-[11px]">
                {Math.round(qrBox.x * 100)}%, {Math.round(qrBox.y * 100)}%
              </span>
            </div>
          )}
        </Card>

        {/* Right: Product / Batch Picker */}
        <Card className="flex flex-col p-5 xl:col-span-3">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">
              3. Select Products ({selectedProducts.length})
            </h2>
            <Select
              value={batchFilter}
              onChange={(e) => handleSelectBatch(e.target.value)}
            >
              <option value="all">All products ({products.length})</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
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
          </div>

          <div className="mt-4 max-h-[460px] flex-1 space-y-1.5 overflow-y-auto pr-1">
            {visibleProducts.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted">
                No products found in this filter.
              </p>
            ) : (
              visibleProducts.map((p) => {
                const checked = selectedIds.has(p.id);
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
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                      checked
                        ? "border-accent/40 bg-accent-soft/50"
                        : "border-border hover:bg-surface-muted/40"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-border-strong bg-surface"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono text-[11px] font-semibold text-foreground">
                        {p.product_code}
                      </div>
                      <div className="truncate text-[11px] text-muted">{p.name}</div>
                    </div>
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
