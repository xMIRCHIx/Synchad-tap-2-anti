import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "tapsync-crm",
    timestamp: new Date().toISOString(),
  });
}
