export type ReviewLanguage = "english" | "hinglish" | "hindi";

export type BusinessCategory =
  | "clothing_store"
  | "photo_studio"
  | "cafe_restaurant"
  | "salon_spa"
  | "makeup_artist"
  | "bakery_sweets"
  | "clinic_dental"
  | "hotel_resort"
  | "gym_fitness"
  | "jewelry_optical"
  | "computer_shop"
  | "mobile_tech"
  | "electronics_furniture"
  | "retail_boutique"
  | "pet_shop"
  | "auto_service"
  | "coaching_education"
  | "real_estate"
  | "general";

export interface CategoryMeta {
  id: BusinessCategory;
  label: string;
  defaultHighlights: string[];
}

export const BUSINESS_CATEGORIES: CategoryMeta[] = [
  {
    id: "clothing_store",
    label: "Clothing / Garments / Saree / Boutique",
    defaultHighlights: [
      "great fabric quality",
      "trendy collection",
      "perfect fitting",
      "fair prices",
      "wide variety",
      "helpful staff",
    ],
  },
  {
    id: "photo_studio",
    label: "Photo Studio / Photography / Videography",
    defaultHighlights: [
      "stunning photo quality",
      "creative angles",
      "great lighting",
      "friendly photographer",
      "neat editing",
      "timely delivery",
    ],
  },
  {
    id: "cafe_restaurant",
    label: "Cafe / Restaurant / Dining",
    defaultHighlights: ["delicious taste", "quick service", "cozy ambience", "fresh quality", "polite staff"],
  },
  {
    id: "bakery_sweets",
    label: "Bakery / Sweets / Cake Shop",
    defaultHighlights: ["fresh & delicious", "amazing taste", "neat packaging", "great variety", "hygienic preparation"],
  },
  {
    id: "salon_spa",
    label: "Salon / Spa / Beauty",
    defaultHighlights: ["skilled stylist", "hygienic setup", "relaxing vibe", "great results", "reasonable pricing"],
  },
  {
    id: "makeup_artist",
    label: "Makeup Artist / Bridal Studio",
    defaultHighlights: ["flawless makeup", "long-lasting finish", "hygienic products", "calm & patient team", "on-time service"],
  },
  {
    id: "clinic_dental",
    label: "Clinic / Dental / Hospital",
    defaultHighlights: ["caring doctor", "clean clinic", "clear explanation", "minimal waiting", "smooth treatment"],
  },
  {
    id: "hotel_resort",
    label: "Hotel / Resort / Stay",
    defaultHighlights: ["spotless rooms", "warm hospitality", "great location", "tasty breakfast", "peaceful stay"],
  },
  {
    id: "gym_fitness",
    label: "Gym / Fitness / Yoga",
    defaultHighlights: ["well-maintained machines", "helpful trainers", "motivating energy", "clean space", "good timings"],
  },
  {
    id: "jewelry_optical",
    label: "Jewelry / Optical / Watch",
    defaultHighlights: ["stunning designs", "genuine quality", "patient staff", "great finishing", "fair pricing"],
  },
  {
    id: "computer_shop",
    label: "Computer / Laptop / CCTV / IT Shop",
    defaultHighlights: [
      "genuine parts",
      "fast repair",
      "honest pricing",
      "helpful guidance",
      "wide accessories range",
      "neat setup",
    ],
  },
  {
    id: "mobile_tech",
    label: "Mobile / Electronics / Repair",
    defaultHighlights: ["fast repair", "genuine parts", "honest pricing", "clear guidance", "friendly service"],
  },
  {
    id: "electronics_furniture",
    label: "Furniture / Home Decor / Appliances",
    defaultHighlights: ["sturdy quality", "modern designs", "fair pricing", "timely delivery", "helpful staff"],
  },
  {
    id: "retail_boutique",
    label: "Retail / Gift / Variety Store",
    defaultHighlights: ["trendy collection", "premium quality", "fair prices", "helpful staff", "great packaging"],
  },
  {
    id: "pet_shop",
    label: "Pet Shop / Grooming / Vet",
    defaultHighlights: ["gentle care", "happy pets", "clean grooming", "helpful advice", "quality products"],
  },
  {
    id: "auto_service",
    label: "Car Wash / Auto / Detailing",
    defaultHighlights: ["spotless finish", "quick turnaround", "fair rates", "skilled team", "attention to detail"],
  },
  {
    id: "coaching_education",
    label: "Coaching / Classes / Institute",
    defaultHighlights: ["clear teaching", "supportive faculty", "good study material", "positive environment", "noticeable progress"],
  },
  {
    id: "real_estate",
    label: "Real Estate / Property Consultant",
    defaultHighlights: ["honest guidance", "transparent dealing", "great options", "timely follow-up", "smooth paperwork"],
  },
  {
    id: "general",
    label: "Other Local Business / Office",
    defaultHighlights: ["great service", "friendly staff", "clean place", "value for money", "quick response"],
  },
];

export function getCategoryMeta(categoryId: string): CategoryMeta {
  return (
    BUSINESS_CATEGORIES.find((c) => c.id === categoryId) ??
    BUSINESS_CATEGORIES[BUSINESS_CATEGORIES.length - 1]
  );
}

export const LOW_RATING_TAGS = [
  "Long wait time",
  "Staff behavior",
  "Quality issue",
  "Pricing / billing",
  "Cleanliness",
  "Order mistake",
];

function pick<T>(arr: T[], seed?: number): T {
  if (typeof seed === "number") {
    return arr[Math.abs(seed) % arr.length];
  }
  return arr[Math.floor(Math.random() * arr.length)];
}

function joinList(items: string[], lang: ReviewLanguage): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  const conj = lang === "hindi" ? "और" : lang === "hinglish" ? "aur" : "and";
  if (items.length === 2) return `${items[0]} ${conj} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} ${conj} ${items[items.length - 1]}`;
}

function categoryNoun(category: string, lang: ReviewLanguage): string {
  const map: Record<string, Record<ReviewLanguage, string>> = {
    clothing_store: { english: "clothing store", hinglish: "clothing store", hindi: "कपड़ों की दुकान" },
    photo_studio: { english: "photo studio", hinglish: "photo studio", hindi: "फोटो स्टूडियो" },
    cafe_restaurant: { english: "place", hinglish: "cafe/restaurant", hindi: "जगह" },
    bakery_sweets: { english: "bakery", hinglish: "bakery", hindi: "बेकरी" },
    salon_spa: { english: "salon", hinglish: "salon", hindi: "सैलून" },
    makeup_artist: { english: "makeup studio", hinglish: "makeup studio", hindi: "मेकअप स्टूडियो" },
    clinic_dental: { english: "clinic", hinglish: "clinic", hindi: "क्लिनिक" },
    hotel_resort: { english: "stay", hinglish: "hotel", hindi: "होटल" },
    gym_fitness: { english: "gym", hinglish: "gym", hindi: "जिम" },
    jewelry_optical: { english: "showroom", hinglish: "showroom", hindi: "शोरूम" },
    computer_shop: { english: "computer store", hinglish: "computer shop", hindi: "कंप्यूटर शॉप" },
    mobile_tech: { english: "store", hinglish: "shop", hindi: "शॉप" },
    electronics_furniture: { english: "showroom", hinglish: "showroom", hindi: "शोरूम" },
    retail_boutique: { english: "store", hinglish: "shop", hindi: "शॉप" },
    pet_shop: { english: "pet care spot", hinglish: "pet shop", hindi: "पेट शॉप" },
    auto_service: { english: "service center", hinglish: "service center", hindi: "सर्विस सेंटर" },
    coaching_education: { english: "institute", hinglish: "coaching institute", hindi: "कोचिंग" },
    real_estate: { english: "agency", hinglish: "property consultant", hindi: "प्रॉपर्टी कंसल्टेंट" },
    general: { english: "place", hinglish: "jagah", hindi: "जगह" },
  };
  return (map[category] ?? map.general)[lang];
}

/**
 * Generates a fresh, natural, human-sounding business-specific review with ZERO API key needed.
 * Combines curated openings, selected highlight chips, category phrasing, and closings
 * into thousands of unique combinations per business.
 */
export function generateSmartReview(params: {
  businessName: string;
  category: string;
  highlights: string[];
  language: ReviewLanguage;
  rating?: number;
  nonce?: number;
}): string {
  const name = params.businessName.trim() || "this place";
  const lang = params.language || "english";
  const noun = categoryNoun(params.category, lang);
  const chosen = params.highlights.filter(Boolean).slice(0, 3);
  const nonce = params.nonce ?? Math.floor(Math.random() * 100000);
  const isFourStar = (params.rating ?? 5) === 4;

  if (lang === "hindi") {
    const openers = [
      `${name} में मेरा अनुभव बहुत शानदार रहा।`,
      `हाल ही में ${name} विज़िट किया और सच में बहुत अच्छा लगा।`,
      `${name} एक बेहतरीन ${noun} है, पूरा अनुभव काफी अच्छा रहा।`,
      `${name} आकर वाकई खुशी हुई, सब कुछ उम्मीद से बढ़कर था।`,
    ];
    const middles =
      chosen.length > 0
        ? [
            `खास तौर पर ${joinList(chosen, "hindi")} काफी पसंद आया।`,
            `यहाँ की ${joinList(chosen, "hindi")} सच में लाजवाब है।`,
            `${joinList(chosen, "hindi")} की वजह से विज़िट और भी बेहतर हो गई।`,
          ]
        : [
            `यहाँ की सर्विस और व्यवहार दोनों बहुत अच्छे लगे।`,
            `स्टाफ काफी मददगार है और क्वालिटी भी बढ़िया है।`,
          ];
    const closers = isFourStar
      ? [
          `ओवरऑल बहुत अच्छा अनुभव रहा, फिर से ज़रूर आऊंगा।`,
          `अच्छी ${noun} है, मैं इसे दूसरों को भी रिकमेंड करूंगा।`,
        ]
      : [
          `मैं सभी को ${name} ज़रूर ट्राई करने की सलाह दूंगा।`,
          `दोबारा आना पक्का है, बेहतरीन काम के लिए शुक्रिया!`,
          `5 स्टार पूरी तरह डिज़र्व करते हैं — ज़रूर विज़िट करें।`,
        ];
    return `${pick(openers, nonce)} ${pick(middles, nonce + 3)} ${pick(closers, nonce + 7)}`;
  }

  if (lang === "hinglish") {
    const openers = [
      `${name} pe mera experience sach me bahut badhiya raha!`,
      `Recently ${name} visit kiya aur honestly bahut pasand aaya.`,
      `${name} ekdum top-notch ${noun} hai, overall vibe mast thi.`,
      `First time ${name} try kiya aur expect se kaafi better nikla.`,
      `Really impressed with ${name} — bahut smooth experience raha.`,
    ];
    const middles =
      chosen.length > 0
        ? [
            `Especially ${joinList(chosen, "hinglish")} ekdum kamaal tha.`,
            `Yaha ka ${joinList(chosen, "hinglish")} sabse best laga.`,
            `${joinList(chosen, "hinglish")} dekh ke maza aa gaya, proper attention dete hain.`,
          ]
        : [
            `Staff bahut polite hai aur kaam ekdum neat & fast tha.`,
            `Service, quality aur ambience — sab balanced tha.`,
          ];
    const closers = isFourStar
      ? [
          `Overall kaafi achha laga, next time phir se aaunga.`,
          `Definitely recommended hai agar achhi ${noun} dhoondh rahe ho!`,
        ]
      : [
          `100% recommend karunga ${name} ko — zaroor visit karo!`,
          `Full 5 stars deserve karte hain, keep it up team!`,
          `Dobara aana pakka hai, thanks for the awesome service!`,
        ];
    return `${pick(openers, nonce)} ${pick(middles, nonce + 5)} ${pick(closers, nonce + 11)}`;
  }

  // English
  const openers = [
    `Had a wonderful experience at ${name}.`,
    `Visited ${name} recently and was genuinely impressed.`,
    `${name} is honestly one of the best experiences I’ve had at a ${noun}.`,
    `Stopped by ${name} today and everything exceeded my expectations.`,
    `Really glad I tried ${name} — smooth experience from start to finish.`,
    `Always a pleasure visiting ${name}.`,
    `Great find! My visit to ${name} went really well.`,
  ];
  const middles =
    chosen.length > 0
      ? [
          `The ${joinList(chosen, "english")} really stood out.`,
          `Especially loved the ${joinList(chosen, "english")}.`,
          `You can tell they care about details — ${joinList(chosen, "english")} made a huge difference.`,
          `Standout highlights were definitely ${joinList(chosen, "english")}.`,
        ]
      : [
          `The team was attentive, welcoming, and kept everything running smoothly.`,
          `Everything felt well-organized and the quality was consistently good.`,
        ];
  const closers = isFourStar
    ? [
        `Very solid experience overall — happy to come back again.`,
        `Definitely worth a visit if you’re nearby.`,
        `Would happily recommend ${name} to friends and family.`,
      ]
    : [
        `Highly recommend checking out ${name} — I’ll definitely be returning!`,
        `Easily deserves five stars. Keep up the great work!`,
        `Will definitely be coming back soon. Thank you to the team!`,
        `Can’t recommend ${name} enough — truly worth it.`,
      ];

  return `${pick(openers, nonce)} ${pick(middles, nonce + 3)} ${pick(closers, nonce + 7)}`;
}
