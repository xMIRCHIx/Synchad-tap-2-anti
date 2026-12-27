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

/**
 * Generates a natural, understated, genuine-sounding Google review with ZERO API key needed.
 * When no highlights are selected, produces a universally applicable review safe for any visitor.
 * Avoids cheesy superlatives or exaggeration so reviews feel real and believable.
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
  const chosen = params.highlights.filter(Boolean).slice(0, 3);
  const nonce = Math.max(0, params.nonce ?? 0);
  const isFourStar = (params.rating ?? 5) === 4;

  // Deterministic, clean, universally applicable first draft (when nonce === 0 & no chips tapped)
  if (nonce === 0 && chosen.length === 0) {
    if (lang === "hindi") {
      return isFourStar
        ? `${name} में अच्छा अनुभव रहा। स्टाफ का व्यवहार ठीक और मददगार था। ओवरऑल संतोषजनक रहा।`
        : `${name} में अच्छा अनुभव रहा। स्टाफ का व्यवहार विनम्र और मददगार था। ओवरऑल सर्विस अच्छी लगी।`;
    }
    if (lang === "hinglish") {
      return isFourStar
        ? `${name} pe achha experience raha. Staff helpful tha aur overall kaam smooth raha.`
        : `${name} pe achha experience raha. Staff polite aur helpful tha, overall service achhi lagi.`;
    }
    return isFourStar
      ? `Good experience at ${name}. Staff was helpful and everything went smoothly.`
      : `Good experience at ${name}. Staff was polite and helpful, and overall service was smooth.`;
  }

  if (lang === "hindi") {
    const openers = [
      `${name} में अच्छा अनुभव रहा।`,
      `हाल ही में ${name} आया था, अनुभव अच्छा रहा।`,
      `${name} पर सब कुछ ठीक और व्यवस्थित रहा।`,
      `${name} में विज़िट अच्छा रहा।`,
    ];
    const middles =
      chosen.length > 0
        ? [
            `खासकर ${joinList(chosen, "hindi")} अच्छा लगा।`,
            `${joinList(chosen, "hindi")} की वजह से अनुभव अच्छा रहा।`,
            `यहाँ की ${joinList(chosen, "hindi")} ठीक लगी।`,
          ]
        : [
            `स्टाफ का व्यवहार विनम्र और मददगार था।`,
            `स्टाफ ने अच्छे से सहयोग किया और काम आसानी से हो गया।`,
            `यहाँ की सर्विस और व्यवहार दोनों अच्छे लगे।`,
            `बातचीत और सर्विस का तरीका ठीक लगा।`,
          ];
    const closers = isFourStar
      ? [
          `ओवरऑल संतोषजनक अनुभव रहा।`,
          `फिर से आने में अच्छा लगेगा।`,
          `ओवरऑल ठीक जगह है।`,
        ]
      : [
          `ओवरऑल सर्विस अच्छी लगी।`,
          `जरूरत पड़ने पर दोबारा ज़रूर आऊंगा।`,
          `दूसरों को भी सुझाव दे सकता हूं।`,
        ];
    return `${pick(openers, nonce)} ${pick(middles, nonce + 3)} ${pick(closers, nonce + 7)}`;
  }

  if (lang === "hinglish") {
    const openers = [
      `${name} pe achha experience raha.`,
      `Recently ${name} visit kiya, overall sab sahi raha.`,
      `${name} pe visit karke achha laga.`,
      `Smooth experience raha ${name} pe.`,
    ];
    const middles =
      chosen.length > 0
        ? [
            `${joinList(chosen, "hinglish")} achha laga.`,
            `Especially ${joinList(chosen, "hinglish")} sahi tha.`,
            `Yaha ka ${joinList(chosen, "hinglish")} kaafi theek laga.`,
          ]
        : [
            `Staff polite aur helpful tha.`,
            `Staff ka behaviour achha tha aur sab smoothly ho gaya.`,
            `Overall service aur dealing achhi lagi.`,
            `Proper attend kiya aur sab easy raha.`,
          ];
    const closers = isFourStar
      ? [
          `Overall decent experience tha.`,
          `Next time bhi visit karunga.`,
          `Achha option hai nearby.`,
        ]
      : [
          `Overall service achhi lagi.`,
          `Recommend kar sakte hain.`,
          `Dobara aane layak jagah hai.`,
        ];
    return `${pick(openers, nonce)} ${pick(middles, nonce + 5)} ${pick(closers, nonce + 11)}`;
  }

  // English — grounded, calm, universal (no hype/superlatives)
  const openers = [
    `Good experience at ${name}.`,
    `Visited ${name} recently and everything went well.`,
    `Had a smooth visit to ${name}.`,
    `Pleasant experience at ${name}.`,
    `Everything was handled well at ${name}.`,
  ];
  const middles =
    chosen.length > 0
      ? [
          `Liked the ${joinList(chosen, "english")}.`,
          `The ${joinList(chosen, "english")} was good.`,
          `Appreciated the ${joinList(chosen, "english")}.`,
        ]
      : [
          `The staff was polite and helpful.`,
          `Staff was approachable and overall service was smooth.`,
          `Helpful team and straightforward experience.`,
          `Good service and polite behaviour overall.`,
        ];
  const closers = isFourStar
    ? [
        `Satisfied with the visit overall.`,
        `Good option if you’re nearby.`,
        `Would visit again.`,
      ]
    : [
        `Happy to recommend.`,
        `Would gladly visit again.`,
        `Overall a reliable experience.`,
      ];

  return `${pick(openers, nonce)} ${pick(middles, nonce + 3)} ${pick(closers, nonce + 7)}`;
}
