import { NextRequest } from "next/server";
import { handleChannelRedirect } from "@/lib/redirect-handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  return handleChannelRedirect(request, code, "nfc");
}
