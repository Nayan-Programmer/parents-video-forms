import "server-only";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

export const fail = (error: string, status = 400, extra: object = {}) =>
  NextResponse.json({ error, ...extra }, { status });

/** Rejects requests that another website makes on a parent's behalf. */
export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  } catch {
    return false;
  }
}

async function clientKey() {
  const h = await headers();
  // Vercel sets x-real-ip itself, so a visitor cannot fake it there
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  return createHash("sha256").update(ip).digest("base64url").slice(0, 22);
}

/** True while the caller is within the limit. `subject` defaults to the visitor's address. */
export async function withinLimit(
  db: SupabaseClient, action: string, limit: number, seconds: number, subject?: string,
) {
  const { data, error } = await db.rpc("hit_rate_limit", {
    p_bucket: `${action}:${subject ?? (await clientKey())}`,
    p_limit: limit,
    p_window_seconds: seconds,
  });
  if (error) throw error;
  return data === true;
}
