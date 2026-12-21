import { NextResponse } from "next/server";
import { briefs, dbErrorCode } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const col = await briefs();
    const docs = await col.find({}, { projection: { _id: 0 } }).toArray();
    return NextResponse.json({ briefs: docs }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: dbErrorCode(e) }, { status: 500 });
  }
}
