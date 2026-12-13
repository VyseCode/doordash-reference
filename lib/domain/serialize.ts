import type { Types } from "mongoose";

export function serialize<T extends Record<string, unknown>>(doc: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc)) {
    if (k === "__v" || k === "passwordHash" || k === "seedKey") continue;
    out[k] = serializeValue(v);
  }
  return out;
}

function serializeValue(v: unknown): unknown {
  if (v === null || v === undefined) return v ?? null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    const maybeId = v as { _bsontype?: string; toString?: () => string };
    if (maybeId._bsontype === "ObjectId" || (v as Types.ObjectId)?._bsontype) return String(v);
    if (Array.isArray(v)) return v.map(serializeValue);
    const rec = v as Record<string, unknown>;
    if (typeof (v as { toJSON?: unknown }).toJSON === "function") {
      return serializeValue((v as { toJSON: () => unknown }).toJSON());
    }
    return serialize(rec);
  }
  return v;
}

export function serializeList<T extends Record<string, unknown>>(docs: T[]): Record<string, unknown>[] {
  return docs.map((d) => serialize(d));
}
