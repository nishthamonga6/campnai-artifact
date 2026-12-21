import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Replaces the artifact's Google Sheets connector: posts [date, brand, link] to a
// Google Apps Script web app (see README) that appends a row to the "Briefs" tab.
export async function POST(req: Request) {
  const url = process.env.SHEET_WEBHOOK_URL;
  if (!url) return NextResponse.json({ logged: false, code: "not_configured" });
  const body = (await req.json().catch(() => null)) as { date?: string; brand?: string; link?: string } | null;
  if (!body) return NextResponse.json({ logged: false, code: "bad_body" }, { status: 400 });
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values: [[body.date ?? "", body.brand ?? "", body.link ?? ""]] }),
      redirect: "follow",
    });
    if (!r.ok) return NextResponse.json({ logged: false, code: "upstream_error" });
    return NextResponse.json({ logged: true, sheetUrl: process.env.SHEET_URL || null });
  } catch {
    return NextResponse.json({ logged: false, code: "upstream_error" });
  }
}
