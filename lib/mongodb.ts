import { MongoClient, type Collection } from "mongodb";

export type Brief = {
  id: string;
  createdAt: number;
  updatedAt: number;
  status: string;
  version: number;
  cur: Record<string, unknown>;
  cost?: Record<string, string>;
  history?: { v: number; at: number; by?: string; change?: string }[];
};

// Reuse one client across hot reloads (dev) and warm serverless invocations (Vercel).
const g = globalThis as unknown as { _mongo?: Promise<MongoClient> };

function client(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g._mongo) {
    g._mongo = new MongoClient(uri).connect().catch((e) => {
      g._mongo = undefined;
      throw e;
    });
  }
  return g._mongo;
}

let indexed = false;
export async function briefs(): Promise<Collection<Brief>> {
  const db = (await client()).db(process.env.MONGODB_DB || "briefboard");
  const col = db.collection<Brief>("briefs");
  if (!indexed) {
    await col.createIndex({ id: 1 }, { unique: true });
    indexed = true;
  }
  return col;
}

export const ID_RE = /^[a-z0-9-]{3,40}$/i;

export function isAdmin(req: Request): boolean {
  const pin = process.env.ADMIN_PIN;
  return !!pin && req.headers.get("x-admin-pin") === pin;
}
