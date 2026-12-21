export interface StandDesignQrBox {
  /** Normalized 0..1 interior white box bounds measured from 1254×1254 artwork */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StandDesign {
  id: string;
  name: string;
  subtitle: string;
  imagePath: string;
  accentSwatch: string;
  /** Matched dark ink color from the artwork for a cohesive print look */
  matchedQrColor: string;
  qrBox: StandDesignQrBox;
}

export const STAND_DESIGNS: StandDesign[] = [
  {
    id: "sky-cat",
    name: "Sky Blue Cat",
    subtitle: "Made you smile? · Tap my paw",
    imagePath: "/designs/sky-cat.jpg",
    accentSwatch: "#bae6fd",
    matchedQrColor: "#0a1236",
    qrBox: { x: 0.5255, y: 0.3134, width: 0.437, height: 0.4346 },
  },
  {
    id: "retro-pc",
    name: "Retro PC",
    subtitle: "How was it? · Tap my mouse",
    imagePath: "/designs/retro-pc.jpg",
    accentSwatch: "#a5e0fa",
    matchedQrColor: "#0b1440",
    qrBox: { x: 0.5183, y: 0.3046, width: 0.4514, height: 0.4577 },
  },
  {
    id: "soft-panda",
    name: "Soft Green Panda",
    subtitle: "How did we do? · Tap here",
    imagePath: "/designs/soft-panda.jpg",
    accentSwatch: "#dff4c6",
    matchedQrColor: "#192610",
    qrBox: { x: 0.5152, y: 0.2847, width: 0.4258, height: 0.4386 },
  },
  {
    id: "lavender-bunny",
    name: "Lavender Bunny",
    subtitle: "Leave a review · Moon & star",
    imagePath: "/designs/lavender-bunny.jpg",
    accentSwatch: "#e4d5fb",
    matchedQrColor: "#0f1242",
    qrBox: { x: 0.5159, y: 0.2879, width: 0.4378, height: 0.4354 },
  },
  {
    id: "peach-puppy",
    name: "Peach Puppy",
    subtitle: "How was it? · Happy puppy",
    imagePath: "/designs/peach-puppy.jpg",
    accentSwatch: "#fdd6bc",
    matchedQrColor: "#2c1608",
    qrBox: { x: 0.5128, y: 0.2951, width: 0.4226, height: 0.425 },
  },
  {
    id: "mint-cat",
    name: "Mint Cat",
    subtitle: "Made you smile? · Mint green",
    imagePath: "/designs/mint-cat.jpg",
    accentSwatch: "#cefad9",
    matchedQrColor: "#0b3a17",
    qrBox: { x: 0.5247, y: 0.3134, width: 0.4386, height: 0.4362 },
  },
  {
    id: "matcha-panda",
    name: "Matcha Panda",
    subtitle: "How did we do? · Leaf theme",
    imagePath: "/designs/matcha-panda.jpg",
    accentSwatch: "#d8f0c0",
    matchedQrColor: "#1b2e0e",
    qrBox: { x: 0.5136, y: 0.2943, width: 0.4219, height: 0.4242 },
  },
  {
    id: "pink-bear",
    name: "Pink Latte Bear",
    subtitle: "Thanks a latte! · Cafe stand",
    imagePath: "/designs/pink-bear.jpg",
    accentSwatch: "#fccad5",
    matchedQrColor: "#3c140e",
    qrBox: { x: 0.5072, y: 0.3022, width: 0.4482, height: 0.4506 },
  },
  {
    id: "orange-cloud",
    name: "Orange Cloud",
    subtitle: "How was it? · Tap phone",
    imagePath: "/designs/orange-cloud.jpg",
    accentSwatch: "#fde8d4",
    matchedQrColor: "#0c1438",
    qrBox: { x: 0.5279, y: 0.3533, width: 0.3892, height: 0.3884 },
  },
];

export interface StandPrintSize {
  id: string;
  label: string;
  inches: number;
  pixels: number;
}

export const STAND_PRINT_SIZES: StandPrintSize[] = [
  { id: "4in", label: "4×4 in · 300 DPI (1200px)", inches: 4, pixels: 1200 },
  { id: "orig", label: "Original Crisp (1254px)", inches: 4.18, pixels: 1254 },
  { id: "5in", label: "5×5 in · 300 DPI (1500px)", inches: 5, pixels: 1500 },
  { id: "6in", label: "6×6 in · 300 DPI (1800px)", inches: 6, pixels: 1800 },
  { id: "8in", label: "8×8 in Ultra (2400px)", inches: 8, pixels: 2400 },
];
