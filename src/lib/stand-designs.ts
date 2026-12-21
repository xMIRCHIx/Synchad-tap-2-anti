export type DesignPlatform = "google_review" | "instagram" | "whatsapp";

export type DesignStyle = "cute" | "cafe" | "minimal" | "luxury";

export interface StandDesignQrBox {
  /** Normalized 0..1 interior white box bounds measured directly from the artwork */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StandDesign {
  id: string;
  name: string;
  subtitle: string;
  platform: DesignPlatform;
  style: DesignStyle;
  imagePath: string;
  accentSwatch: string;
  /** Matched dark ink color from the artwork for a cohesive print look */
  matchedQrColor: string;
  qrBox: StandDesignQrBox;
}

export const DESIGN_PLATFORMS: {
  id: DesignPlatform | "all";
  label: string;
  shortLabel: string;
  emptyHint: string;
}[] = [
  {
    id: "google_review",
    label: "Google Reviews",
    shortLabel: "Google",
    emptyHint: "No Google Review designs yet.",
  },
  {
    id: "instagram",
    label: "Instagram",
    shortLabel: "Instagram",
    emptyHint: "Instagram stand designs slot is ready — upload images anytime and they will appear here separately.",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    shortLabel: "WhatsApp",
    emptyHint: "WhatsApp stand designs slot is ready — upload images anytime and they will appear here separately.",
  },
  {
    id: "all",
    label: "All Designs",
    shortLabel: "All",
    emptyHint: "No designs found.",
  },
];

export const DESIGN_STYLES: { id: DesignStyle | "all"; label: string }[] = [
  { id: "all", label: "All Styles" },
  { id: "cute", label: "Cute & Mascot" },
  { id: "cafe", label: "Cafe & Food" },
  { id: "minimal", label: "Minimal & Modern" },
  { id: "luxury", label: "Luxury & Heritage" },
];

export const STAND_DESIGNS: StandDesign[] = [
  // --- CUTE & MASCOT (8) ---
  {
    id: "sky-cat",
    name: "Sky Blue Cat",
    subtitle: "Made you smile? · Tap my paw",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/sky-cat.jpg",
    accentSwatch: "#bae6fd",
    matchedQrColor: "#0a1236",
    qrBox: { x: 0.5255, y: 0.3134, width: 0.437, height: 0.4346 },
  },
  {
    id: "retro-pc",
    name: "Retro PC",
    subtitle: "How was it? · Tap my mouse",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/retro-pc.jpg",
    accentSwatch: "#a5e0fa",
    matchedQrColor: "#0b1440",
    qrBox: { x: 0.5183, y: 0.3046, width: 0.4514, height: 0.4577 },
  },
  {
    id: "soft-panda",
    name: "Soft Green Panda",
    subtitle: "How did we do? · Tap here",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/soft-panda.jpg",
    accentSwatch: "#dff4c6",
    matchedQrColor: "#192610",
    qrBox: { x: 0.5152, y: 0.2847, width: 0.4258, height: 0.4386 },
  },
  {
    id: "lavender-bunny",
    name: "Lavender Bunny",
    subtitle: "Leave a review · Moon & star",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/lavender-bunny.jpg",
    accentSwatch: "#e4d5fb",
    matchedQrColor: "#0f1242",
    qrBox: { x: 0.5159, y: 0.2879, width: 0.4378, height: 0.4354 },
  },
  {
    id: "peach-puppy",
    name: "Peach Puppy",
    subtitle: "How was it? · Happy puppy",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/peach-puppy.jpg",
    accentSwatch: "#fdd6bc",
    matchedQrColor: "#2c1608",
    qrBox: { x: 0.5128, y: 0.2951, width: 0.4226, height: 0.425 },
  },
  {
    id: "mint-cat",
    name: "Mint Cat",
    subtitle: "Made you smile? · Mint green",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/mint-cat.jpg",
    accentSwatch: "#cefad9",
    matchedQrColor: "#0b3a17",
    qrBox: { x: 0.5247, y: 0.3134, width: 0.4386, height: 0.4362 },
  },
  {
    id: "matcha-panda",
    name: "Matcha Panda",
    subtitle: "How did we do? · Leaf theme",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/matcha-panda.jpg",
    accentSwatch: "#d8f0c0",
    matchedQrColor: "#1b2e0e",
    qrBox: { x: 0.5136, y: 0.2943, width: 0.4219, height: 0.4242 },
  },
  {
    id: "orange-cloud",
    name: "Orange Cloud",
    subtitle: "How was it? · Tap phone",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/orange-cloud.jpg",
    accentSwatch: "#fde8d4",
    matchedQrColor: "#0c1438",
    qrBox: { x: 0.5279, y: 0.3533, width: 0.3892, height: 0.3884 },
  },

  // --- CAFE & FOOD (4) ---
  {
    id: "pink-bear",
    name: "Pink Latte Bear",
    subtitle: "Thanks a latte! · Cafe stand",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/pink-bear.jpg",
    accentSwatch: "#fccad5",
    matchedQrColor: "#3c140e",
    qrBox: { x: 0.5072, y: 0.3022, width: 0.4482, height: 0.4506 },
  },
  {
    id: "strawberry-cat",
    name: "Strawberry Cup Cat",
    subtitle: "How was your visit? · Cafe cat",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/strawberry-cat.jpg",
    accentSwatch: "#fbcfe0",
    matchedQrColor: "#4a1f0f",
    qrBox: { x: 0.5183, y: 0.3804, width: 0.4346, height: 0.4346 },
  },
  {
    id: "sage-latte",
    name: "Sage Latte Art",
    subtitle: "Minimal sage · Coffee cup",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/sage-latte.jpg",
    accentSwatch: "#b9ceb2",
    matchedQrColor: "#142615",
    qrBox: { x: 0.5283, y: 0.355, width: 0.4042, height: 0.395 },
  },
  {
    id: "spill-beans",
    name: "Spill The Beans",
    subtitle: "Espresso red · Receipt QR",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/spill-beans.jpg",
    accentSwatch: "#9b1c1c",
    matchedQrColor: "#1b1411",
    qrBox: { x: 0.5981, y: 0.3453, width: 0.3301, height: 0.3246 },
  },

  // --- MINIMAL & MODERN (3) ---
  {
    id: "blue-bubble",
    name: "Electric Blue Bubble",
    subtitle: "Clean white · 3D glass NFC",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/blue-bubble.jpg",
    accentSwatch: "#2563eb",
    matchedQrColor: "#061038",
    qrBox: { x: 0.5279, y: 0.3636, width: 0.433, height: 0.4346 },
  },
  {
    id: "editorial-red",
    name: "Editorial Orange",
    subtitle: "Serif print · Cream & red",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/editorial-red.jpg",
    accentSwatch: "#ea580c",
    matchedQrColor: "#111111",
    qrBox: { x: 0.5359, y: 0.508, width: 0.3684, height: 0.3644 },
  },
  {
    id: "navy-waves",
    name: "Minimal Navy Waves",
    subtitle: "Clean corporate · Subtle lines",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/navy-waves.jpg",
    accentSwatch: "#1e3a8a",
    matchedQrColor: "#081436",
    qrBox: { x: 0.512, y: 0.3349, width: 0.3923, height: 0.3923 },
  },

  // --- LUXURY & HERITAGE (3) ---
  {
    id: "maroon-arch",
    name: "Royal Maroon Arch",
    subtitle: "Fine dining · Gold frame",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/maroon-arch.jpg",
    accentSwatch: "#600816",
    matchedQrColor: "#480610",
    qrBox: { x: 0.512, y: 0.4426, width: 0.3652, height: 0.3692 },
  },
  {
    id: "noir-gold",
    name: "Noir Gold Luxury",
    subtitle: "Matte black · Art-deco gold",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/noir-gold.jpg",
    accentSwatch: "#18181b",
    matchedQrColor: "#111111",
    qrBox: { x: 0.5128, y: 0.3381, width: 0.3892, height: 0.386 },
  },
  {
    id: "heritage-palace",
    name: "Heritage Palace",
    subtitle: "Royal blue · Hotel & resort",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/heritage-palace.jpg",
    accentSwatch: "#1e3a5f",
    matchedQrColor: "#0a214a",
    qrBox: { x: 0.5383, y: 0.5199, width: 0.3485, height: 0.3421 },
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
