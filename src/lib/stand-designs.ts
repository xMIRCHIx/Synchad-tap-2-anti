export type DesignPlatform = "google_review" | "instagram" | "whatsapp" | "all_in_one";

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
  /** True for NFC tap-only stands with no QR white box */
  tapOnly?: boolean;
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
    id: "all_in_one",
    label: "All-in-One",
    shortLabel: "All-in-One",
    emptyHint: "All-in-One Link Hub stand designs appear here.",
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

  // --- NICHE & THEMED BATCH 3 (9) ---
  {
    id: "lavender-bear",
    name: "Lavender Tee Bear",
    subtitle: "Clothing · Boutique & kids",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/lavender-bear.jpg",
    accentSwatch: "#e9d5ff",
    matchedQrColor: "#4a1e59",
    qrBox: { x: 0.5208, y: 0.3325, width: 0.4075, height: 0.4192 },
  },
  {
    id: "cloudy-raccoon",
    name: "Cloudy Raccoon",
    subtitle: "Cozy pastel · Stars & moon",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/cloudy-raccoon.jpg",
    accentSwatch: "#ddd6fe",
    matchedQrColor: "#0f1545",
    qrBox: { x: 0.5308, y: 0.3267, width: 0.4342, height: 0.4575 },
  },
  {
    id: "pet-shop-puppy",
    name: "Pet Shop Puppy",
    subtitle: "Pet store · Grooming & vet",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/pet-shop-puppy.jpg",
    accentSwatch: "#99f6e4",
    matchedQrColor: "#084047",
    qrBox: { x: 0.5192, y: 0.345, width: 0.4317, height: 0.4325 },
  },
  {
    id: "bouquet-bunny",
    name: "Tulip Bouquet Bunny",
    subtitle: "Florist · Gift & bakery",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/bouquet-bunny.jpg",
    accentSwatch: "#bae6fd",
    matchedQrColor: "#153d1b",
    qrBox: { x: 0.5415, y: 0.323, width: 0.425, height: 0.429 },
  },
  {
    id: "icecream-cone",
    name: "Ice Cream Cone",
    subtitle: "Dessert · Parlour & bakery",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/icecream-cone.jpg",
    accentSwatch: "#fed7aa",
    matchedQrColor: "#3f2213",
    qrBox: { x: 0.5292, y: 0.3675, width: 0.4192, height: 0.4242 },
  },
  {
    id: "pizza-chef",
    name: "Chef Pizza Slice",
    subtitle: "Pizzeria · Italian & food",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/pizza-chef.jpg",
    accentSwatch: "#fecaca",
    matchedQrColor: "#6e0c0c",
    qrBox: { x: 0.5217, y: 0.38, width: 0.4042, height: 0.4042 },
  },
  {
    id: "retro-polaroid",
    name: "Retro Polaroid",
    subtitle: "Photo studio · Creator & gifts",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/retro-polaroid.jpg",
    accentSwatch: "#fde68a",
    matchedQrColor: "#3d130a",
    qrBox: { x: 0.5417, y: 0.3733, width: 0.395, height: 0.3967 },
  },
  {
    id: "neon-sneaker",
    name: "Neon Sneaker",
    subtitle: "Shoe store · Streetwear & gym",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/neon-sneaker.jpg",
    accentSwatch: "#bef264",
    matchedQrColor: "#111111",
    qrBox: { x: 0.5308, y: 0.3633, width: 0.4333, height: 0.4367 },
  },
  {
    id: "salon-poodle",
    name: "Salon Diva Poodle",
    subtitle: "Beauty salon · Spa & parlour",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/salon-poodle.jpg",
    accentSwatch: "#fbcfe8",
    matchedQrColor: "#4f0d16",
    qrBox: { x: 0.5275, y: 0.3833, width: 0.4192, height: 0.4167 },
  },

  // --- GOOGLE REVIEWS BATCH 4 (4) ---
  {
    id: "google-teal-gold-wave",
    name: "Teal Gold Wave",
    subtitle: "5-star luxury · Gold rim",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/google-teal-gold-wave.jpg",
    accentSwatch: "#042f40",
    matchedQrColor: "#072240",
    qrBox: { x: 0.56, y: 0.4992, width: 0.3325, height: 0.3325 },
  },
  {
    id: "google-tap-only",
    name: "Classic 5-Star Tap Only",
    subtitle: "NFC only · No QR code",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/google-tap-only.jpg",
    accentSwatch: "#1d4ed8",
    matchedQrColor: "#0a1e5c",
    tapOnly: true,
    qrBox: { x: 0.5, y: 0.5, width: 0.3, height: 0.3 },
  },
  {
    id: "navy-gold-mandala",
    name: "Navy Gold Guilloche",
    subtitle: "Corporate · Gold mandala",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/navy-gold-mandala.jpg",
    accentSwatch: "#0a1a4a",
    matchedQrColor: "#05133d",
    qrBox: { x: 0.5375, y: 0.4, width: 0.4117, height: 0.41 },
  },
  {
    id: "pixel-mobile-bot",
    name: "Pixel Mobile Robot",
    subtitle: "Tech shop · Mobile store",
    platform: "google_review",
    style: "cute",
    imagePath: "/designs/pixel-mobile-bot.jpg",
    accentSwatch: "#93c5fd",
    matchedQrColor: "#0a1a4a",
    qrBox: { x: 0.5167, y: 0.3467, width: 0.4275, height: 0.4267 },
  },

  // --- GOOGLE REVIEWS BATCH 5 (6) ---
  {
    id: "google-heritage-arch",
    name: "Heritage Jharokha Arch",
    subtitle: "Royal palace · Gold arch NFC",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/google-heritage-arch.jpg",
    accentSwatch: "#1e3a5f",
    matchedQrColor: "#081744",
    qrBox: { x: 0.5415, y: 0.555, width: 0.3445, height: 0.3405 },
  },
  {
    id: "google-noir-gold-arch",
    name: "Noir Gold Arch Deco",
    subtitle: "Matte black · Gold arch NFC",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/google-noir-gold-arch.jpg",
    accentSwatch: "#18181b",
    matchedQrColor: "#111111",
    qrBox: { x: 0.5207, y: 0.4418, width: 0.3557, height: 0.3533 },
  },
  {
    id: "google-desert-sunset",
    name: "Terracotta Desert Sunset",
    subtitle: "Warm peach · Sun & hills",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/google-desert-sunset.jpg",
    accentSwatch: "#ea580c",
    matchedQrColor: "#3a160c",
    qrBox: { x: 0.5447, y: 0.5199, width: 0.3397, height: 0.3317 },
  },
  {
    id: "google-olive-wreath",
    name: "Olive Botanical Wreath",
    subtitle: "Organic cream · Cafe & spa",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/google-olive-wreath.jpg",
    accentSwatch: "#4d7c0f",
    matchedQrColor: "#0d3211",
    qrBox: { x: 0.5183, y: 0.4498, width: 0.3174, height: 0.3086 },
  },
  {
    id: "google-cobalt-blue",
    name: "Cobalt Blue Modern",
    subtitle: "Sky blue · Bold NFC circle",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/google-cobalt-blue.jpg",
    accentSwatch: "#0b3ad9",
    matchedQrColor: "#031a6b",
    qrBox: { x: 0.5367, y: 0.4793, width: 0.3357, height: 0.3357 },
  },
  {
    id: "google-clean-5star",
    name: "Clean White 5-Star",
    subtitle: "Google bar · Universal stand",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/google-clean-5star.jpg",
    accentSwatch: "#2563eb",
    matchedQrColor: "#0f2557",
    qrBox: { x: 0.5303, y: 0.3357, width: 0.39, height: 0.3876 },
  },

  // --- GOOGLE REVIEWS BATCH 6 (4) ---
  {
    id: "google-silver-wave",
    name: "Brushed Silver Wave",
    subtitle: "Centered QR · Matte charcoal",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/google-silver-wave.jpg",
    accentSwatch: "#27272a",
    matchedQrColor: "#111111",
    qrBox: { x: 0.2671, y: 0.2608, width: 0.4641, height: 0.4689 },
  },
  {
    id: "google-clean-line",
    name: "Clean Blue Divider",
    subtitle: "Crisp white · Corporate NFC",
    platform: "google_review",
    style: "minimal",
    imagePath: "/designs/google-clean-line.jpg",
    accentSwatch: "#0f4df5",
    matchedQrColor: "#041645",
    qrBox: { x: 0.5678, y: 0.4394, width: 0.3581, height: 0.3541 },
  },
  {
    id: "google-vinyl-record",
    name: "Vinyl Record Sound Off",
    subtitle: "Retro editorial · Cafe & studio",
    platform: "google_review",
    style: "cafe",
    imagePath: "/designs/google-vinyl-record.jpg",
    accentSwatch: "#ea580c",
    matchedQrColor: "#111111",
    qrBox: { x: 0.6539, y: 0.5566, width: 0.3198, height: 0.3182 },
  },
  {
    id: "google-peacock-maroon",
    name: "Royal Peacock Maroon",
    subtitle: "Gold mandala · Bridal & dining",
    platform: "google_review",
    style: "luxury",
    imagePath: "/designs/google-peacock-maroon.jpg",
    accentSwatch: "#5c0615",
    matchedQrColor: "#4a0511",
    qrBox: { x: 0.5303, y: 0.4777, width: 0.3915, height: 0.3756 },
  },

  // --- INSTAGRAM (4) ---
  {
    id: "insta-neon-lens",
    name: "Neon Camera Lens",
    subtitle: "Dark neon · Glass lens NFC",
    platform: "instagram",
    style: "luxury",
    imagePath: "/designs/insta-neon-lens.jpg",
    accentSwatch: "#a21caf",
    matchedQrColor: "#6b0f6e",
    qrBox: { x: 0.5223, y: 0.37, width: 0.4226, height: 0.4115 },
  },
  {
    id: "insta-classic-wave",
    name: "Classic Insta Wave",
    subtitle: "Gradient top · Clean white",
    platform: "instagram",
    style: "minimal",
    imagePath: "/designs/insta-classic-wave.jpg",
    accentSwatch: "#ec4899",
    matchedQrColor: "#9b1c6d",
    qrBox: { x: 0.5885, y: 0.5813, width: 0.2959, height: 0.2847 },
  },
  {
    id: "insta-raccoon",
    name: "Raccoon Selfie",
    subtitle: "Cute pastel · Purple scarf",
    platform: "instagram",
    style: "cute",
    imagePath: "/designs/insta-raccoon.jpg",
    accentSwatch: "#c4b5fd",
    matchedQrColor: "#4c1d73",
    qrBox: { x: 0.5167, y: 0.3309, width: 0.4442, height: 0.4418 },
  },
  {
    id: "insta-camera-cat",
    name: "Camera Cat",
    subtitle: "Cute bow · Polaroid NFC",
    platform: "instagram",
    style: "cute",
    imagePath: "/designs/insta-camera-cat.jpg",
    accentSwatch: "#f5d0fe",
    matchedQrColor: "#5c1a6e",
    qrBox: { x: 0.5175, y: 0.3246, width: 0.4155, height: 0.4242 },
  },

  // --- WHATSAPP (13) ---
  {
    id: "wa-silver-wave",
    name: "WA Brushed Silver Wave",
    subtitle: "Centered QR · Matte charcoal",
    platform: "whatsapp",
    style: "minimal",
    imagePath: "/designs/wa-silver-wave.jpg",
    accentSwatch: "#27272a",
    matchedQrColor: "#111111",
    qrBox: { x: 0.2687, y: 0.2608, width: 0.4625, height: 0.4689 },
  },
  {
    id: "wa-clean-line",
    name: "WA Clean Green Divider",
    subtitle: "Crisp white · Business chat",
    platform: "whatsapp",
    style: "minimal",
    imagePath: "/designs/wa-clean-line.jpg",
    accentSwatch: "#16a34a",
    matchedQrColor: "#041645",
    qrBox: { x: 0.5678, y: 0.4394, width: 0.3581, height: 0.3549 },
  },
  {
    id: "wa-vintage-phone",
    name: "WA Vintage Rotary Phone",
    subtitle: "Retro editorial · Let's talk",
    platform: "whatsapp",
    style: "cafe",
    imagePath: "/designs/wa-vintage-phone.jpg",
    accentSwatch: "#14532d",
    matchedQrColor: "#111111",
    qrBox: { x: 0.5797, y: 0.4187, width: 0.3892, height: 0.3884 },
  },
  {
    id: "wa-peacock-maroon",
    name: "WA Royal Peacock Maroon",
    subtitle: "Gold mandala · Bridal & dining",
    platform: "whatsapp",
    style: "luxury",
    imagePath: "/designs/wa-peacock-maroon.jpg",
    accentSwatch: "#5c0615",
    matchedQrColor: "#4a0511",
    qrBox: { x: 0.5311, y: 0.4777, width: 0.3907, height: 0.3756 },
  },
  {
    id: "wa-heritage-palace",
    name: "WA Heritage Jharokha",
    subtitle: "Royal palace · Gold arch NFC",
    platform: "whatsapp",
    style: "luxury",
    imagePath: "/designs/wa-heritage-palace.jpg",
    accentSwatch: "#1e3a5f",
    matchedQrColor: "#081744",
    qrBox: { x: 0.5391, y: 0.5191, width: 0.3684, height: 0.37 },
  },
  {
    id: "wa-noir-gold",
    name: "WA Noir Gold Arch",
    subtitle: "Matte black · Art-deco gold",
    platform: "whatsapp",
    style: "luxury",
    imagePath: "/designs/wa-noir-gold.jpg",
    accentSwatch: "#18181b",
    matchedQrColor: "#111111",
    qrBox: { x: 0.5056, y: 0.4242, width: 0.3708, height: 0.37 },
  },
  {
    id: "wa-desert-sunset",
    name: "WA Terracotta Sunset",
    subtitle: "Warm peach · Sun & hills",
    platform: "whatsapp",
    style: "minimal",
    imagePath: "/designs/wa-desert-sunset.jpg",
    accentSwatch: "#c2410c",
    matchedQrColor: "#4a1c0c",
    qrBox: { x: 0.5319, y: 0.4665, width: 0.3772, height: 0.3684 },
  },
  {
    id: "wa-olive-wreath",
    name: "WA Olive Wreath",
    subtitle: "Organic cream · Cafe & spa",
    platform: "whatsapp",
    style: "cafe",
    imagePath: "/designs/wa-olive-wreath.jpg",
    accentSwatch: "#4d7c0f",
    matchedQrColor: "#0d3211",
    qrBox: { x: 0.5072, y: 0.4386, width: 0.3389, height: 0.3301 },
  },
  {
    id: "wa-cobalt-blue",
    name: "WA Cobalt Blue",
    subtitle: "Sky blue · Bold NFC circle",
    platform: "whatsapp",
    style: "minimal",
    imagePath: "/designs/wa-cobalt-blue.jpg",
    accentSwatch: "#0b3ad9",
    matchedQrColor: "#031a6b",
    qrBox: { x: 0.5311, y: 0.4665, width: 0.3461, height: 0.3469 },
  },
  {
    id: "wa-forest-gold-wave",
    name: "Forest Gold Wave",
    subtitle: "Chat with us · Gold rim",
    platform: "whatsapp",
    style: "luxury",
    imagePath: "/designs/wa-forest-gold-wave.jpg",
    accentSwatch: "#013c20",
    matchedQrColor: "#03532c",
    qrBox: { x: 0.559, y: 0.5183, width: 0.3317, height: 0.3214 },
  },
  {
    id: "wa-emerald-gold",
    name: "Emerald Gold Waves",
    subtitle: "Luxury green · Gold rim",
    platform: "whatsapp",
    style: "luxury",
    imagePath: "/designs/wa-emerald-gold.jpg",
    accentSwatch: "#047857",
    matchedQrColor: "#064026",
    qrBox: { x: 0.5311, y: 0.3716, width: 0.4011, height: 0.4011 },
  },
  {
    id: "wa-classic-wave",
    name: "Classic WhatsApp Wave",
    subtitle: "Clean green · Chat badge",
    platform: "whatsapp",
    style: "minimal",
    imagePath: "/designs/wa-classic-wave.jpg",
    accentSwatch: "#16a34a",
    matchedQrColor: "#075e34",
    qrBox: { x: 0.5742, y: 0.5558, width: 0.3022, height: 0.2951 },
  },
  {
    id: "wa-garden-frog",
    name: "Garden Frog",
    subtitle: "Cute daisy · Pastel green",
    platform: "whatsapp",
    style: "cute",
    imagePath: "/designs/wa-garden-frog.jpg",
    accentSwatch: "#bbf7d0",
    matchedQrColor: "#0f4f1d",
    qrBox: { x: 0.5199, y: 0.3692, width: 0.425, height: 0.4075 },
  },

  // --- ALL-IN-ONE (Link Hub: Google Review + Instagram + WhatsApp + Tap NFC) ---
  {
    id: "allinone-connect-noir-gold",
    name: "Connect With Us · Noir Gold",
    subtitle: "All-in-One · Scan QR + Tap NFC (IG · WA · Google)",
    platform: "all_in_one",
    style: "luxury",
    imagePath: "/designs/allinone-connect-noir-gold.jpg",
    accentSwatch: "#0f0e0d",
    matchedQrColor: "#111111",
    qrBox: { x: 0.0821, y: 0.2584, width: 0.382, height: 0.3724 },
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

/* =====================================================================
 * 4-in-1 Wide Landscape Combo Counter Stands (Separate Filter & Studio)
 * ===================================================================== */

export type ComboSlotKey = "google" | "instagram" | "whatsapp" | "upi";

export interface ComboSlot {
  key: ComboSlotKey;
  label: string;
  placeholder: string;
  inkColor: string;
  box: StandDesignQrBox;
}

export interface ComboDesign {
  id: string;
  name: string;
  subtitle: string;
  imagePath: string;
  widthPx: number;
  heightPx: number;
  slots: ComboSlot[];
  logoCircle: {
    cx: number;
    cy: number;
    /** Radius relative to image width */
    rPxRatio: number;
  };
}

export interface ComboPrintSize {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  widthPx: number;
  heightPx: number;
}

export const COMBO_DESIGNS: ComboDesign[] = [
  {
    id: "combo-4in1-gold",
    name: "4-in-1 Luxury Gold Counter Stand",
    subtitle: "Google · Instagram · WhatsApp · UPI + Center Logo",
    imagePath: "/designs/combo-4in1-gold.jpg",
    widthPx: 2000,
    heightPx: 1375,
    slots: [
      {
        key: "google",
        label: "Google Review",
        placeholder: "https://g.page/r/.../review",
        inkColor: "#1d4ed8",
        box: { x: 0.059, y: 0.1433, width: 0.1815, height: 0.264 },
      },
      {
        key: "instagram",
        label: "Instagram",
        placeholder: "https://instagram.com/yourshop",
        inkColor: "#be185d",
        box: { x: 0.2925, y: 0.1433, width: 0.1815, height: 0.264 },
      },
      {
        key: "whatsapp",
        label: "WhatsApp",
        placeholder: "https://wa.me/91...",
        inkColor: "#15803d",
        box: { x: 0.5255, y: 0.1433, width: 0.1815, height: 0.264 },
      },
      {
        key: "upi",
        label: "Pay Us (UPI)",
        placeholder: "upi://pay?pa=shop@upi&pn=Shop",
        inkColor: "#0f2744",
        box: { x: 0.759, y: 0.1433, width: 0.1815, height: 0.264 },
      },
    ],
    logoCircle: { cx: 0.5, cy: 0.6996, rPxRatio: 0.066 },
  },
];

export const COMBO_PRINT_SIZES: ComboPrintSize[] = [
  { id: "6in", label: "6 × 4.1 in · 300 DPI (Desk · 2-up A4)", widthIn: 6, heightIn: 4.125, widthPx: 1800, heightPx: 1238 },
  { id: "orig", label: "Original Crisp (2000 × 1375px)", widthIn: 6.67, heightIn: 4.58, widthPx: 2000, heightPx: 1375 },
  { id: "8in", label: "8 × 5.5 in · 300 DPI (Counter Stand)", widthIn: 8, heightIn: 5.5, widthPx: 2400, heightPx: 1650 },
  { id: "9in", label: "9 × 6.2 in · 300 DPI (Acrylic Stand)", widthIn: 9, heightIn: 6.1875, widthPx: 2700, heightPx: 1856 },
  { id: "12in", label: "12 × 8.25 in · 300 DPI (Large Stand)", widthIn: 12, heightIn: 8.25, widthPx: 3600, heightPx: 2475 },
];
