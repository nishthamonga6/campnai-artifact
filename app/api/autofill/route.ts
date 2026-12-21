import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TYPES = ["Awareness", "Performance / installs", "Product launch", "UGC for ads", "Always-on", "Event / offline"];
const PLATS = ["Instagram", "YouTube", "YouTube Shorts", "LinkedIn", "X", "Moj / ShareChat"];
const TIERS = ["Nano (<10K)", "Micro (10–100K)", "Mid (100–500K)", "Macro (500K–1M)", "Mega (1M+)"];

// The client asks this to decide whether to show the "Paste what the client sent" box.
export async function GET() {
  return NextResponse.json({ enabled: !!process.env.ANTHROPIC_API_KEY });
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ code: "not_configured" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { raw?: string; today?: string } | null;
  const raw = body?.raw?.trim();
  if (!raw) return NextResponse.json({ code: "empty" }, { status: 400 });
  if (raw.length > 20000) return NextResponse.json({ code: "too_long" }, { status: 400 });
  const today = body?.today || new Date().toDateString();

  const prompt = `You extract an influencer marketing campaign brief from a client's message or call notes for an Indian agency. Return ONLY a JSON object. Use only these keys, and leave out any key the text does not state (never guess):
brand, campaign (the campaign or launch name), poc (client contact name), objective, deliverables, niche, count (integer number of creators), age, gender (one of "Mostly male","Mostly female","Balanced"), geo, lang, budget (total rupees, integer; convert lakh/L/k), perCreator (rupees per creator, integer), listDue (YYYY-MM-DD), golive (YYYY-MM-DD), approver, avoid, notes2 (anything useful that fits no other key),
types (array from ${JSON.stringify(TYPES)}), platforms (array from ${JSON.stringify(PLATS)}), tiers (array from ${JSON.stringify(TIERS)}).
Today is ${today}; resolve relative dates from it.
Text:
"""${raw}"""`;

  try {
    const client = new Anthropic();
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: prompt }],
    });
    if (res.stop_reason === "refusal") return NextResponse.json({ code: "refused" }, { status: 422 });
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return NextResponse.json({ code: "no_json" }, { status: 422 });
    return NextResponse.json({ fields: JSON.parse(match[0]) });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ code: "rate_limited" }, { status: 429 });
    if (e instanceof Anthropic.AuthenticationError) return NextResponse.json({ code: "bad_key" }, { status: 500 });
    console.error(e);
    return NextResponse.json({ code: "error" }, { status: 500 });
  }
}
