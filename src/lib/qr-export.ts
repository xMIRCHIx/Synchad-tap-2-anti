"use client";

import JSZip from "jszip";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";
import type { QrConfig } from "@/types/database";

export function buildQrStylingOptions(data: string, cfg: QrConfig, size = 1200) {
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

export interface QrExportItem {
  product_code: string;
  name: string;
  qr_link: string;
  qr_config?: QrConfig | null;
}

export async function downloadSingleQrPng(item: QrExportItem, fallbackConfig?: QrConfig) {
  const QRCodeStyling = (await import("qr-code-styling")).default;
  const cfg: QrConfig = {
    ...DEFAULT_QR_CONFIG,
    ...(fallbackConfig ?? {}),
    ...(item.qr_config ?? {}),
  };
  const instance = new QRCodeStyling(buildQrStylingOptions(item.qr_link, cfg, 1600));
  await instance.download({
    name: `${item.product_code}-qr`,
    extension: "png",
  });
}

export async function downloadSingleQrSvg(item: QrExportItem, fallbackConfig?: QrConfig) {
  const QRCodeStyling = (await import("qr-code-styling")).default;
  const cfg: QrConfig = {
    ...DEFAULT_QR_CONFIG,
    ...(fallbackConfig ?? {}),
    ...(item.qr_config ?? {}),
  };
  const instance = new QRCodeStyling({
    ...buildQrStylingOptions(item.qr_link, cfg, 1000),
    type: "svg",
  });
  await instance.download({
    name: `${item.product_code}-qr`,
    extension: "svg",
  });
}

export async function downloadBulkQrZip(
  items: QrExportItem[],
  zipFilename: string,
  fallbackConfig?: QrConfig,
  format: "png" | "svg" = "png"
) {
  const QRCodeStyling = (await import("qr-code-styling")).default;
  const zip = new JSZip();

  for (const item of items) {
    const cfg: QrConfig = {
      ...DEFAULT_QR_CONFIG,
      ...(fallbackConfig ?? {}),
      ...(item.qr_config ?? {}),
    };
    const instance = new QRCodeStyling({
      ...buildQrStylingOptions(item.qr_link, cfg, format === "svg" ? 1000 : 1400),
      type: format === "svg" ? "svg" : "canvas",
    });
    const raw = await instance.getRawData(format);
    if (!raw) continue;
    const blob =
      raw instanceof Blob
        ? raw
        : new Blob([new Uint8Array(raw)], {
            type: format === "svg" ? "image/svg+xml" : "image/png",
          });
    const safeName = item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28);
    zip.file(`${item.product_code}-${safeName}-qr.${format}`, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipFilename;
  a.click();
  URL.revokeObjectURL(url);
}
