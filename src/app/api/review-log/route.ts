import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      productId?: string;
      rating?: number;
      tags?: string[];
      reviewText?: string;
      reviewerName?: string;
      reviewerPhone?: string;
      routedTo?: "internal" | "google";
    };

    const rating = Math.round(Number(body.rating));
    if (!body.productId || rating < 1 || rating > 5) {
      return NextResponse.json({ error: "Invalid rating" }, { status: 400 });
    }

    const supabase = createSupabaseAdminClient();
    const { data: prod } = await supabase
      .from("products")
      .select("id, customer_id")
      .eq("id", body.productId)
      .maybeSingle();

    if (!prod) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const { error } = await supabase.from("customer_reviews").insert({
      product_id: prod.id,
      customer_id: prod.customer_id,
      rating,
      tags: Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
        : [],
      review_text: typeof body.reviewText === "string" ? body.reviewText.trim().slice(0, 1500) || null : null,
      reviewer_name: typeof body.reviewerName === "string" ? body.reviewerName.trim().slice(0, 80) || null : null,
      reviewer_phone: typeof body.reviewerPhone === "string" ? body.reviewerPhone.trim().slice(0, 30) || null : null,
      routed_to: body.routedTo === "google" ? "google" : "internal",
      status: "new",
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
