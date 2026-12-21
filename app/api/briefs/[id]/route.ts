import { NextResponse } from "next/server";
import { briefs, ID_RE, isAdmin, type Brief } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Only the admin (Aditya, via ADMIN_PIN) may change the brand cost; everyone else keeps the stored value.
function guardBrandCost(req: Request, incoming: Record<string, string> | undefined, stored: Brief | null) {
  if (!incoming || isAdmin(req)) return incoming;
  return { ...incoming, brand: stored?.cost?.brand ?? "" };
}

// Full replace (the artifact's doc.set): new brief or re-brief.
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!ID_RE.test(id)) return bad("bad_id");
  const body = (await req.json().catch(() => null)) as Brief | null;
  if (!body || typeof body !== "object") return bad("bad_body");
  try {
    const col = await briefs();
    const stored = await col.findOne({ id });
    const doc: Brief = { ...body, id, cost: guardBrandCost(req, body.cost, stored) };
    await col.replaceOne({ id }, doc, { upsert: true });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("db_error", 500);
  }
}

// Partial update (the artifact's doc.update): status, cost, updatedAt.
const PATCHABLE = new Set(["status", "cost", "updatedAt"]);
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!ID_RE.test(id)) return bad("bad_id");
  const body = (await req.json().catch(() => null)) as Partial<Brief> | null;
  if (!body || typeof body !== "object") return bad("bad_body");
  try {
    const col = await briefs();
    const stored = await col.findOne({ id });
    if (!stored) return bad("not_found", 404);
    const set: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(body)) if (PATCHABLE.has(k)) set[k] = v;
    if (set.cost) set.cost = guardBrandCost(req, set.cost as Record<string, string>, stored);
    await col.updateOne({ id }, { $set: set });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("db_error", 500);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!ID_RE.test(id)) return bad("bad_id");
  try {
    const col = await briefs();
    await col.deleteOne({ id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("db_error", 500);
  }
}
