import "server-only";
import dns from "node:dns/promises";
import net from "node:net";
import { BUSINESS_CATEGORIES, getCategoryMeta, type BusinessCategory } from "@/lib/review-generator";

export interface WebsiteAutofillResult {
  website_url: string;
  business_name: string;
  category: BusinessCategory;
  highlights: string[];
  about_business: string;
  source: "gemini" | "metadata";
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) return true;
    if (lower.startsWith("::ffff:")) {
      return isPrivateIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

function validateAndNormalizeWebsiteUrl(raw: string): { url?: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { error: "Enter a business website URL first." };

  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    return { error: "Enter a valid website URL (e.g. https://myshop.com)." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { error: "Only http:// or https:// websites are supported." };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    !host.includes(".")
  ) {
    return { error: "Private or local URLs cannot be scanned." };
  }

  if (net.isIP(host) && isPrivateIp(host)) {
    return { error: "Private IP addresses cannot be scanned." };
  }

  // Politely steer users away from Google Maps/Review links which block scraping
  if (
    host === "g.page" ||
    host.endsWith(".g.page") ||
    host === "maps.app.goo.gl" ||
    ((host === "google.com" || host.endsWith(".google.com") || host.includes("google.")) &&
      parsed.pathname.toLowerCase().includes("/maps"))
  ) {
    return {
      error:
        "Google Maps/Review links block auto-reading. Paste the shop's own website URL (or type 1–2 lines in About Business below).",
    };
  }

  return { url: parsed.toString() };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : " ";
    });
}

function cleanText(raw: string, maxLen: number): string {
  return decodeHtmlEntities(raw).replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function extractMetaContent(html: string, nameOrProp: string): string {
  const escaped = nameOrProp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(
    `<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
    "i"
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["'][^>]*>`,
    "i"
  );
  const match = html.match(re1) || html.match(re2);
  return match?.[1] ? cleanText(match[1], 360) : "";
}

function extractJsonLdSummary(html: string): string {
  const snippets: string[] = [];
  const matches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of matches) {
    if (!m[1]) continue;
    try {
      const parsed = JSON.parse(m[1].trim()) as Record<string, unknown> | Record<string, unknown>[];
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const type = typeof item["@type"] === "string" ? item["@type"] : "";
        const name = typeof item.name === "string" ? item.name : "";
        const desc = typeof item.description === "string" ? item.description : "";
        if (name || desc) {
          snippets.push([type, name, desc].filter(Boolean).join(" — "));
        }
      }
    } catch {
      // Ignore invalid JSON-LD blocks
    }
    if (snippets.join(" ").length > 600) break;
  }
  return cleanText(snippets.join(" | "), 600);
}

function extractVisibleText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return cleanText(stripped, 1800);
}

const CATEGORY_KEYWORDS: { id: BusinessCategory; words: string[] }[] = [
  {
    id: "photo_studio",
    words: ["photo", "photography", "photographer", "wedding shoot", "pre-wedding", "portrait", "videography", "cinematography", "studio", "album", "drone"],
  },
  {
    id: "clothing_store",
    words: ["clothing", "garment", "apparel", "saree", "lehenga", "kurta", "kurti", "sherwani", "fashion", "boutique", "fabric", "wear", "shirt", "dress", "textile", "ethnic"],
  },
  {
    id: "bakery_sweets",
    words: ["bakery", "cake", "pastry", "sweet", "mithai", "dessert", "cupcake", "bread", "cookie", "confectionery"],
  },
  {
    id: "cafe_restaurant",
    words: ["cafe", "coffee", "restaurant", "dining", "bistro", "kitchen", "biryani", "pizza", "burger", "menu", "food", "dine"],
  },
  {
    id: "makeup_artist",
    words: ["makeup", "bridal makeup", "mua", "hd makeup", "airbrush", "mehendi"],
  },
  {
    id: "salon_spa",
    words: ["salon", "spa", "haircut", "hair", "facial", "barber", "grooming", "massage", "beauty parlour", "beauty"],
  },
  {
    id: "clinic_dental",
    words: ["clinic", "dental", "dentist", "hospital", "doctor", "patient", "treatment", "physio", "derma", "medical", "diagnostic"],
  },
  {
    id: "hotel_resort",
    words: ["hotel", "resort", "stay", "booking", "room", "suite", "homestay", "villa", "lodge"],
  },
  {
    id: "gym_fitness",
    words: ["gym", "fitness", "workout", "yoga", "pilates", "crossfit", "trainer", "cardio"],
  },
  {
    id: "jewelry_optical",
    words: ["jewel", "jewelry", "jewellery", "gold", "silver", "diamond", "optical", "eyewear", "glasses", "watch"],
  },
  {
    id: "computer_shop",
    words: ["computer", "laptop", "pc build", "desktop", "printer", "cctv", "graphics card", "motherboard", "ssd", "ram", "it store", "keyboard", "monitor"],
  },
  {
    id: "mobile_tech",
    words: ["mobile", "iphone", "smartphone", "repair", "gadget", "electronics", "screen replacement"],
  },
  {
    id: "electronics_furniture",
    words: ["furniture", "sofa", "mattress", "decor", "interior", "appliance", "wooden", "wardrobe"],
  },
  {
    id: "pet_shop",
    words: ["pet", "dog", "cat", "puppy", "vet", "veterinary", "grooming"],
  },
  {
    id: "auto_service",
    words: ["car wash", "detailing", "garage", "auto", "bike", "tyre", "ppf", "ceramic coating", "service center"],
  },
  {
    id: "coaching_education",
    words: ["coaching", "academy", "institute", "tuition", "classes", "course", "exam", "neet", "jee", "ielts", "school"],
  },
  {
    id: "real_estate",
    words: ["real estate", "property", "broker", "flat", "apartment", "plot", "builder", "realtor", "housing"],
  },
  {
    id: "retail_boutique",
    words: ["gift", "store", "shop", "mart", "stationery", "toy", "cosmetic"],
  },
];

function detectCategory(corpus: string): BusinessCategory {
  const lower = corpus.toLowerCase();
  let bestId: BusinessCategory = "general";
  let bestScore = 0;

  for (const entry of CATEGORY_KEYWORDS) {
    let score = 0;
    for (const w of entry.words) {
      if (lower.includes(w)) {
        score += w.includes(" ") ? 3 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = entry.id;
    }
  }
  return bestId;
}

function guessBusinessName(rawTitle: string, ogSiteName: string, hostname: string): string {
  if (ogSiteName && ogSiteName.length >= 2 && ogSiteName.length <= 60) {
    return ogSiteName;
  }
  if (rawTitle) {
    const split = rawTitle.split(/\s[|\-–—:]\s/).map((s) => s.trim()).filter(Boolean);
    const candidate = split[0] || rawTitle;
    if (candidate.length >= 2 && candidate.length <= 60) return candidate;
  }
  const cleanHost = hostname.replace(/^www\./i, "").split(".")[0] || hostname;
  return cleanHost.replace(/[-_]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

async function readBodyLimited(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return (await res.text()).slice(0, maxBytes);
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let bytes = 0;
  let out = "";
  while (bytes < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      bytes += value.byteLength;
      out += decoder.decode(value, { stream: true });
    }
  }
  try {
    await reader.cancel();
  } catch {
    // Ignore cancel errors
  }
  return out;
}

async function extractWithGemini(params: {
  apiKey: string;
  websiteUrl: string;
  title: string;
  description: string;
  jsonLd: string;
  bodyText: string;
}): Promise<Omit<WebsiteAutofillResult, "website_url" | "source"> | null> {
  const allowedIds = BUSINESS_CATEGORIES.map((c) => `${c.id} (${c.label})`).join("\n- ");
  const prompt = [
    `Analyze this local business website metadata and extract a factual profile for Google Review generation.`,
    `Allowed category IDs:\n- ${allowedIds}`,
    `Website URL: ${params.websiteUrl}`,
    params.title ? `Title: ${params.title}` : "",
    params.description ? `Meta Description: ${params.description}` : "",
    params.jsonLd ? `Structured Data: ${params.jsonLd}` : "",
    `Page Text Snippet: ${params.bodyText.slice(0, 1400)}`,
    `Return ONLY valid JSON with these exact keys:`,
    `{"business_name":"short brand name","category":"one exact allowed category id","highlights":["4 to 6 short specific services/strengths (2-4 words each)"],"about_business":"1 to 2 factual sentences describing what this business actually sells or does"}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(params.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 320,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(7000),
      }
    );

    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    const parsed = JSON.parse(raw.replace(/^```json\s*|\s*```$/g, "")) as {
      business_name?: string;
      category?: string;
      highlights?: string[];
      about_business?: string;
    };

    const validIds = new Set(BUSINESS_CATEGORIES.map((c) => c.id));
    const category: BusinessCategory =
      parsed.category && validIds.has(parsed.category as BusinessCategory)
        ? (parsed.category as BusinessCategory)
        : "general";

    const highlights = Array.isArray(parsed.highlights)
      ? parsed.highlights.map((h) => String(h).trim()).filter(Boolean).slice(0, 6)
      : getCategoryMeta(category).defaultHighlights.slice(0, 5);

    const about = typeof parsed.about_business === "string" ? parsed.about_business.trim().slice(0, 400) : "";
    const businessName = typeof parsed.business_name === "string" ? parsed.business_name.trim().slice(0, 80) : "";
    if (!businessName && !about) return null;

    return {
      business_name: businessName,
      category,
      highlights: highlights.length > 0 ? highlights : getCategoryMeta(category).defaultHighlights.slice(0, 5),
      about_business: about,
    };
  } catch {
    return null;
  }
}

export async function analyzeBusinessWebsite(
  rawUrl: string,
  geminiApiKey?: string
): Promise<{ result?: WebsiteAutofillResult; error?: string }> {
  const checked = validateAndNormalizeWebsiteUrl(rawUrl);
  if (checked.error || !checked.url) {
    return { error: checked.error || "Invalid URL." };
  }

  const parsedUrl = new URL(checked.url);

  // DNS SSRF check before connecting
  try {
    const records = await dns.lookup(parsedUrl.hostname, { all: true });
    if (!records.length || records.some((r) => isPrivateIp(r.address))) {
      return { error: "Website resolves to a restricted/private network address." };
    }
  } catch {
    return { error: "Could not reach that website domain. Check the spelling and try again." };
  }

  let html = "";
  let finalUrl = checked.url;
  try {
    const res = await fetch(checked.url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "TapSyncProfileHelper/1.0 (+https://tap.synchad.online)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(6500),
    });

    if (!res.ok) {
      return {
        error:
          res.status === 403 || res.status === 429 || res.status === 503
            ? "This website blocks automatic reading. Please type 1–2 lines in About Business below."
            : `Website returned HTTP ${res.status}. Fill About Business manually.`,
      };
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("text/html") && !contentType.toLowerCase().includes("xhtml")) {
      return { error: "URL did not return a normal web page." };
    }

    // Re-check final URL after redirects for SSRF
    if (res.url) {
      const postRedirect = validateAndNormalizeWebsiteUrl(res.url);
      if (postRedirect.error) return { error: postRedirect.error };
      finalUrl = postRedirect.url || finalUrl;
    }

    html = await readBodyLimited(res, 200_000);
  } catch {
    return { error: "Website timed out or blocked the request. Type 1–2 lines in About Business below." };
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1] ? cleanText(titleMatch[1], 160) : "";
  const ogSiteName = extractMetaContent(html, "og:site_name");
  const ogTitle = extractMetaContent(html, "og:title");
  const description =
    extractMetaContent(html, "description") || extractMetaContent(html, "og:description");
  const keywords = extractMetaContent(html, "keywords");
  const jsonLd = extractJsonLdSummary(html);
  const bodyText = extractVisibleText(html);

  const combined = [title, ogSiteName, ogTitle, description, keywords, jsonLd, bodyText].join(" ");
  if (combined.trim().length < 25) {
    return { error: "Could not read enough text from this website (it may be empty or JS-only). Fill About Business manually." };
  }

  // Try Gemini extraction if key provided
  const cleanKey = (geminiApiKey || "").trim();
  if (cleanKey) {
    const ai = await extractWithGemini({
      apiKey: cleanKey,
      websiteUrl: finalUrl,
      title: title || ogTitle,
      description,
      jsonLd,
      bodyText,
    });
    if (ai) {
      const fallbackName = guessBusinessName(title || ogTitle, ogSiteName, parsedUrl.hostname);
      return {
        result: {
          website_url: finalUrl,
          business_name: ai.business_name || fallbackName,
          category: ai.category,
          highlights: ai.highlights,
          about_business: ai.about_business || description,
          source: "gemini",
        },
      };
    }
  }

  // Deterministic metadata fallback (works with zero API key)
  const category = detectCategory(`${title} ${ogTitle} ${description} ${keywords} ${jsonLd} ${bodyText.slice(0, 700)}`);
  const meta = getCategoryMeta(category);
  const parsedKeywords = keywords
    ? keywords
        .split(",")
        .map((k) => k.trim())
        .filter((k) => k.length >= 3 && k.length <= 32)
        .slice(0, 4)
    : [];
  const mergedHighlights = Array.from(new Set([...parsedKeywords, ...meta.defaultHighlights])).slice(0, 6);
  const businessName = guessBusinessName(title || ogTitle, ogSiteName, parsedUrl.hostname);
  const about = (description || jsonLd || "").slice(0, 320);

  return {
    result: {
      website_url: finalUrl,
      business_name: businessName,
      category,
      highlights: mergedHighlights,
      about_business: about,
      source: "metadata",
    },
  };
}
