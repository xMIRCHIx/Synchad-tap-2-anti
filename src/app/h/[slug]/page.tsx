import type { Metadata } from "next";
import { after } from "next/server";
import { headers } from "next/headers";
import { Link2Off } from "lucide-react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { HubView } from "@/components/hubs/hub-view";
import type { SmartHub } from "@/lib/smart-hubs";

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
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#090b0f] px-6 text-white">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-slate-300">
            <Link2Off className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-lg font-semibold">
            {hub ? "This hub is currently paused" : "Link hub not found"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {hub
              ? "The business has temporarily disabled this page. Please check back shortly."
              : "Please double-check the QR code or NFC card link."}
          </p>
        </div>
      </div>
    );
  }

  // Non-blocking view counter (skips obvious bots/crawlers)
  const hdrs = await headers();
  const ua = hdrs.get("user-agent") || "";
  const isBot = /bot|crawl|spider|preview|whatsapp|facebookexternalhit|slackbot/i.test(ua);
  if (!isBot) {
    after(async () => {
      try {
        const supabase = createSupabaseAdminClient();
        await supabase.rpc("increment_smart_hub_view", { p_slug: hub.slug });
      } catch {
        // Non-fatal
      }
    });
  }

  return <HubView hub={hub} />;
}
