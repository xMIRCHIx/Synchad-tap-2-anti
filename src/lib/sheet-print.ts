export interface SheetPreset {
  id: string;
  label: string;
  sublabel: string;
  widthMm: number;
  heightMm: number;
}

export interface CardSizePreset {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  widthMm: number;
  heightMm: number;
}

export type SheetOrientation = "portrait" | "landscape";
export type GridAlign = "top-left" | "center";

export const MM_PER_INCH = 25.4;
export const PT_PER_MM = 72 / MM_PER_INCH;

export const SHEET_PRESETS: SheetPreset[] = [
  { id: "a4", label: "A4 Sheet", sublabel: "210 × 297 mm", widthMm: 210, heightMm: 297 },
  { id: "a3", label: "A3 Sheet", sublabel: "297 × 420 mm", widthMm: 297, heightMm: 420 },
  { id: "12x18", label: "12 × 18 in (Print Shop)", sublabel: "304.8 × 457.2 mm", widthMm: 304.8, heightMm: 457.2 },
  { id: "letter", label: "US Letter", sublabel: "215.9 × 279.4 mm", widthMm: 215.9, heightMm: 279.4 },
  { id: "legal", label: "Legal", sublabel: "215.9 × 355.6 mm", widthMm: 215.9, heightMm: 355.6 },
  { id: "custom", label: "Custom Size", sublabel: "Enter mm", widthMm: 210, heightMm: 297 },
];

export const CARD_SIZE_PRESETS: CardSizePreset[] = [
  { id: "2in", label: "2 × 2 in", widthIn: 2, heightIn: 2, widthMm: 50.8, heightMm: 50.8 },
  { id: "3in", label: "3 × 3 in", widthIn: 3, heightIn: 3, widthMm: 76.2, heightMm: 76.2 },
  { id: "3.5in", label: "3.5 × 3.5 in", widthIn: 3.5, heightIn: 3.5, widthMm: 88.9, heightMm: 88.9 },
  { id: "4in", label: "4 × 4 in", widthIn: 4, heightIn: 4, widthMm: 101.6, heightMm: 101.6 },
  { id: "5in", label: "5 × 5 in", widthIn: 5, heightIn: 5, widthMm: 127, heightMm: 127 },
  { id: "6in", label: "6 × 6 in", widthIn: 6, heightIn: 6, widthMm: 152.4, heightMm: 152.4 },
  { id: "custom", label: "Custom", widthIn: 4, heightIn: 4, widthMm: 101.6, heightMm: 101.6 },
];

export interface SheetLayout {
  sheetWmm: number;
  sheetHmm: number;
  cardWmm: number;
  cardHmm: number;
  gapMm: number;
  marginMm: number;
  cols: number;
  rows: number;
  perSheet: number;
  gridWmm: number;
  gridHmm: number;
  offsetXmm: number;
  offsetYmm: number;
  unusedRightMm: number;
  unusedBottomMm: number;
  /** Number of cards that would fit if portrait/landscape were swapped */
  altPerSheet: number;
  /** Smaller margin (if any) that unlocks more cards on this sheet orientation */
  suggestedMarginMm: number | null;
  suggestedMarginPerSheet: number;
}

function fitCount(spanMm: number, itemMm: number, gapMm: number, marginMm: number): number {
  if (itemMm <= 0) return 0;
  const usable = spanMm - marginMm * 2;
  if (usable < itemMm - 0.01) return 0;
  return Math.max(0, Math.floor((usable + gapMm + 0.01) / (itemMm + gapMm)));
}

export function computeSheetLayout(params: {
  sheetWmm: number;
  sheetHmm: number;
  cardWmm: number;
  cardHmm: number;
  gapMm: number;
  marginMm: number;
  align: GridAlign;
}): SheetLayout {
  const { sheetWmm, sheetHmm, cardWmm, cardHmm } = params;
  const gapMm = Math.max(0, params.gapMm);
  const marginMm = Math.max(0, params.marginMm);

  const cols = fitCount(sheetWmm, cardWmm, gapMm, marginMm);
  const rows = fitCount(sheetHmm, cardHmm, gapMm, marginMm);
  const perSheet = cols * rows;

  const gridWmm = cols > 0 ? cols * cardWmm + (cols - 1) * gapMm : 0;
  const gridHmm = rows > 0 ? rows * cardHmm + (rows - 1) * gapMm : 0;

  const offsetXmm =
    cols > 0
      ? params.align === "center"
        ? Math.max(0, (sheetWmm - gridWmm) / 2)
        : marginMm
      : marginMm;
  const offsetYmm =
    rows > 0
      ? params.align === "center"
        ? Math.max(0, (sheetHmm - gridHmm) / 2)
        : marginMm
      : marginMm;

  const unusedRightMm = cols > 0 ? Math.max(0, sheetWmm - (offsetXmm + gridWmm)) : sheetWmm;
  const unusedBottomMm = rows > 0 ? Math.max(0, sheetHmm - (offsetYmm + gridHmm)) : sheetHmm;

  // Check if flipping sheet orientation fits more cards
  const altCols = fitCount(sheetHmm, cardWmm, gapMm, marginMm);
  const altRows = fitCount(sheetWmm, cardHmm, gapMm, marginMm);
  const altPerSheet = altCols * altRows;

  // Check if a tighter safe margin (2mm or 0mm) unlocks extra cards (e.g. 4x4 in on A4 -> 4 cards at 2mm margin!)
  let suggestedMarginMm: number | null = null;
  let suggestedMarginPerSheet = perSheet;
  for (const candidate of [2, 1, 0]) {
    if (candidate >= marginMm) continue;
    const cCount = fitCount(sheetWmm, cardWmm, gapMm, candidate) * fitCount(sheetHmm, cardHmm, gapMm, candidate);
    if (cCount > suggestedMarginPerSheet) {
      suggestedMarginMm = candidate;
      suggestedMarginPerSheet = cCount;
      break;
    }
  }

  return {
    sheetWmm,
    sheetHmm,
    cardWmm,
    cardHmm,
    gapMm,
    marginMm,
    cols,
    rows,
    perSheet,
    gridWmm,
    gridHmm,
    offsetXmm,
    offsetYmm,
    unusedRightMm,
    unusedBottomMm,
    altPerSheet,
    suggestedMarginMm,
    suggestedMarginPerSheet,
  };
}

export interface SheetSlot {
  col: number;
  row: number;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
}

export function buildSheetSlots(layout: SheetLayout): SheetSlot[] {
  const slots: SheetSlot[] = [];
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      slots.push({
        col: c,
        row: r,
        xMm: layout.offsetXmm + c * (layout.cardWmm + layout.gapMm),
        yMm: layout.offsetYmm + r * (layout.cardHmm + layout.gapMm),
        wMm: layout.cardWmm,
        hMm: layout.cardHmm,
      });
    }
  }
  return slots;
}
