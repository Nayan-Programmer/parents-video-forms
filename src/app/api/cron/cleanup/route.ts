import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { removeStoredFiles } from "@/lib/submissions";
import { createServiceClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

function authorised(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Runs daily: clears uploads that were abandoned more than a day ago, with their files. */
export async function GET(request: Request) {
  if (!authorised(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = createServiceClient();
  const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();

  const { data: drafts, error } = await db
    .from("submissions").select("id, submission_files(storage_path)")
    .eq("status", "uploading").lt("created_at", dayAgo).limit(200);
  if (error) {
    console.error("cleanup failed", error);
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }

  let removed = 0;
  for (const draft of drafts) {
    try {
      await removeStoredFiles(db, draft.submission_files.map((f) => f.storage_path));
      const result = await db.from("submissions").delete().eq("id", draft.id).eq("status", "uploading");
      if (result.error) throw result.error;
      removed++;
    } catch (e) {
      console.error("cleanup skipped a draft", draft.id, e);
    }
  }

  await db.from("rate_limits").delete().lt("window_start", dayAgo);
  return NextResponse.json({ removed });
}
