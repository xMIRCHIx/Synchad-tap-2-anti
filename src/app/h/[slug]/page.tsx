import type { Metadata } from "next";
import { after } from "next/server";
import { headers } from "next/headers";
import { Link2Off } from "lucide-react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { HubView } from "@/components/hubs/hub-view";
import type { HubLinkItem, SmartHub } from "@/lib/smart-hubs";
import { getPublicBaseUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function loadHub(slug: string): Promise<SmartHub | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("smart_hubs")
    .select("*")
    .eq("slug", clean)
    .maybeSingle();
  if (error || !data) return null;
  return data as SmartHub;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const hub = await loadHub(slug);
  if (!hub || !hub.is_active) {
    return { title: "Link Hub" };
  }
  return {
    title: hub.title,
    description: hub.subtitle || `All links for ${hub.title}`,
    openGraph: {
      title: hub.title,
      description: hub.subtitle || `Tap to connect with ${hub.title}`,
      images: hub.logo_url ? [hub.logo_url] : undefined,
    },
  };
}

export default async function PublicSmartHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const hub = await loadHub(slug);

  if (!hub || !hub.is_active) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#f5f7f6] px-6 text-[#111827]">
        <div className="w-full max-w-sm rounded-[26px] border border-[#e5ece9] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e8f5ee] text-[#146c43]">
            <Link2Off className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-lg font-bold">
            {hub ? "This hub is currently paused" : "Link hub not found"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#667085]">
            {hub
              ? "The business has temporarily disabled this page. Please check back shortly."
              : "Please double-check the QR code or NFC card link."}
          </p>
        </div>
      </div>
    );
  }

  // Smart Auto-Routing: if this hub is attached to any TapSync NFC/QR card,
  // dynamically route any `google_review` button inside the hub to that card's
  // Smart Review Helper (`/r/[qr_short_code]`) so 1-3★ stays private in the
  // dashboard and 4-5★ generates AI reviews + opens Google!
  const supabase = createSupabaseAdminClient();
  const hubPathPattern = `%/h/${hub.slug}%`;
  const { data: linkedProd } = await supabase
    .from("products")
    .select("id, qr_short_code")
    .ilike("destination_url", hubPathPattern)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  let resolvedHub: SmartHub = hub;
  if (linkedProd?.qr_short_code && Array.isArray(hub.links)) {
    const baseUrl = getPublicBaseUrl().replace(/\/+$/, "");
    const helperUrl = `${baseUrl}/r/${linkedProd.qr_short_code}`;

    // If the hub had a raw g.page/writereview link, ensure review_profiles knows about it
    const rawGoogleItem = (hub.links as HubLinkItem[]).find(
      (l) => l.type === "google_review" && l.url && !l.url.includes("/r/")
    );
    if (rawGoogleItem?.url) {
      after(async () => {
        try {
          const adminDb = createSupabaseAdminClient();
          const { data: prof } = await adminDb
            .from("review_profiles")
            .select("product_id, google_review_url")
            .eq("product_id", linkedProd.id)
            .maybeSingle();
          if (!prof) {
            await adminDb.from("review_profiles").insert({
              product_id: linkedProd.id,
              enabled: true,
              business_name: hub.title,
              category: "general",
              google_review_url: rawGoogleItem.url,
            });
          } else if (!prof.google_review_url) {
            await adminDb
              .from("review_profiles")
              .update({ google_review_url: rawGoogleItem.url })
              .eq("product_id", linkedProd.id);
          }
        } catch {
          // Non-fatal
        }
      });
    }

    resolvedHub = {
      ...hub,
      links: (hub.links as HubLinkItem[]).map((lnk) =>
        lnk.type === "google_review" ? { ...lnk, url: helperUrl } : lnk
      ),
    };
  }

  // Non-blocking view counter (skips obvious bots/crawlers)
  const hdrs = await headers();
  const ua = hdrs.get("user-agent") || "";
  const isBot = /bot|crawl|spider|preview|whatsapp|facebookexternalhit|slackbot/i.test(ua);
  if (!isBot) {
    after(async () => {
      try {
        const adminDb = createSupabaseAdminClient();
        await adminDb.rpc("increment_smart_hub_view", { p_slug: hub.slug });
      } catch {
        // Non-fatal
      }
    });
  }

  return <HubView hub={resolvedHub} />;
}
