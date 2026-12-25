export type IdTagStyle = "camouflage" | "faint" | "clear";
export type IdTagPosition = "bottom-right" | "bottom-center" | "edge" | "top-right";

const OPACITY_BY_STYLE: Record<IdTagStyle, number> = {
  camouflage: 0.55, // Prints crisply up close after ink absorption/lamination
  faint: 0.38,
  clear: 0.82,
};

const SIZE_RATIO_BY_STYLE: Record<IdTagStyle, number> = {
  camouflage: 0.015, // ~1.5mm on a 4×4 in card — discreet yet readable in real print
  faint: 0.013,
  clear: 0.018,
};

/**
 * Samples the actual canvas background behind the tag position and picks a
 * subtle auto-contrasting ink so the serial camouflages seamlessly into every
 * design (pastel, white, cream, or matte black) while staying readable up close.
 */
function sampleTagColor(
  ctx: CanvasRenderingContext2D,
  sampleX: number,
  sampleY: number,
  fallbackDarkInk: string
): string {
  try {
    const cx = Math.max(0, Math.min(ctx.canvas.width - 1, Math.round(sampleX)));
    const cy = Math.max(0, Math.min(ctx.canvas.height - 1, Math.round(sampleY)));
    const data = ctx.getImageData(cx, cy, 1, 1).data;
    const lum = 0.299 * data[0] + 0.587 * data[1] + 0.114 * data[2];
    // Dark backgrounds -> soft light ink; light/pastel backgrounds -> matched dark ink
    return lum < 128 ? "#f1f5f9" : fallbackDarkInk;
  } catch {
    return fallbackDarkInk;
  }
}

export function drawMicroIdTag(params: {
  ctx: CanvasRenderingContext2D;
  text: string;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  matchedDarkInk: string;
  style?: IdTagStyle;
  position?: IdTagPosition;
}) {
  const {
    ctx,
    text,
    drawX,
    drawY,
    drawW,
    drawH,
    matchedDarkInk,
    style = "camouflage",
    position = "edge",
  } = params;

  const refSide = Math.min(drawW, drawH);
  const fontSize = Math.max(9, Math.round(refSide * SIZE_RATIO_BY_STYLE[style]));
  const alpha = OPACITY_BY_STYLE[style];

  ctx.save();
  ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.globalAlpha = alpha;

  if (position === "edge") {
    // Rotated vertically along the outer right edge — never overlaps bottom hearts/text
    const tx = drawX + drawW - Math.round(refSide * 0.012);
    const ty = drawY + drawH - Math.round(refSide * 0.045);
    const color = sampleTagColor(ctx, tx - fontSize, ty - fontSize * 2, matchedDarkInk);
    ctx.fillStyle = color;
    ctx.translate(tx, ty);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(text, 0, 0);
  } else if (position === "top-right") {
    const tx = drawX + drawW - Math.round(refSide * 0.02);
    const ty = drawY + Math.round(refSide * 0.016);
    const color = sampleTagColor(ctx, tx - fontSize * 2, ty + fontSize, matchedDarkInk);
    ctx.fillStyle = color;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText(text, tx, ty);
  } else if (position === "bottom-center") {
    const tx = drawX + drawW / 2;
    const ty = drawY + drawH - Math.round(refSide * 0.008);
    const color = sampleTagColor(ctx, tx, ty - fontSize, matchedDarkInk);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(text, tx, ty);
  } else {
    const tx = drawX + drawW - Math.round(refSide * 0.018);
    const ty = drawY + drawH - Math.round(refSide * 0.008);
    const color = sampleTagColor(ctx, tx - fontSize * 2, ty - fontSize, matchedDarkInk);
    ctx.fillStyle = color;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(text, tx, ty);
  }

  ctx.restore();
}

export const ID_TAG_STYLES: { id: IdTagStyle; label: string }[] = [
  { id: "camouflage", label: "Camouflage (Auto)" },
  { id: "faint", label: "Ultra-Faint" },
  { id: "clear", label: "Readable" },
];

export const ID_TAG_POSITIONS: { id: IdTagPosition; label: string }[] = [
  { id: "bottom-right", label: "Bottom-Right (Under QR)" },
  { id: "bottom-center", label: "Bottom Center" },
  { id: "edge", label: "Side Edge (Vertical)" },
  { id: "top-right", label: "Top-Right Corner" },
];
