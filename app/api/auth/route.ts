import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

// Checks the x-admin-pin header against ADMIN_PIN. Used to unlock the brand cost field.
export async function POST(req: Request) {
  return NextResponse.json({ admin: isAdmin(req) });
}
