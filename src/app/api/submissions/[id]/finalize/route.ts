import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fail } from "@/lib/api";
import { BUCKET } from "@/lib/config";
import { loadOwnDraft } from "@/lib/drafts";
import { matchesSignature } from "@/lib/file-types";
import { removeStoredFiles } from "@/lib/submissions";
import type { FileRow } from "@/lib/types";

/** Looks at the file actually sitting in storage: is it there, whole, and what it claims to be? */
async function inspect(db: SupabaseClient, file: FileRow): Promise<"ok" | "missing" | "invalid"> {
  const bucket = db.storage.from(BUCKET);

  const { data: info, error } = await bucket.info(file.storage_path);
  if (error || !info) {
    const status = Number((error as { status?: number } | null)?.status);
    if (!error || status === 404 || status === 400) return "missing";
    throw error;
  }
  if (Number(info.size) !== Number(file.size_bytes)) return "invalid";

  const signed = await bucket.createSignedUrl(file.storage_path, 60);
  if (signed.error) throw signed.error;
  const stop = new AbortController();
  const response = await fetch(signed.data.signedUrl, {
    headers: { Range: "bytes=0-1023" },
    cache: "no-store",
    signal: AbortSignal.any([stop.signal, AbortSignal.timeout(20_000)]),
  });
  if (!response.ok || !response.body) throw new Error(`Could not read ${file.storage_path}: ${response.status}`);

  // Read only the first piece, even if the server ignores the Range header
  const reader = response.body.getReader();
  const head = new Uint8Array(1024);
  let filled = 0;
  while (filled < 1024) {
    const { done, value } = await reader.read();
    if (done) break;
    head.set(value.subarray(0, 1024 - filled), filled);
    filled += value.length;
  }
  // Abort instead of awaiting reader.cancel(), which never settles on Next's patched fetch
  stop.abort();

  return matchesSignature(file.original_name, head) ? "ok" : "invalid";
}

/** Step 3 of 3: the only place a draft becomes a submission. */
export async function POST(request: Request, { params }: RouteContext<"/api/submissions/[id]/finalize">) {
  try {
    const loaded = await loadOwnDraft(request, (await params).id);
    if (loaded.response) return loaded.response;
    const { db, draft, student } = loaded;
    if (draft.submitted) return NextResponse.json({ publicId: draft.publicId });

    const results = await Promise.all(draft.files.map(async (file) => ({ file, state: await inspect(db, file) })));

    const invalid = results.filter((r) => r.state === "invalid");
    if (invalid.length) {
      await removeStoredFiles(db, draft.files.map((f) => f.storage_path));
      await db.from("submissions").delete().eq("id", draft.id).eq("status", "uploading");
      const names = invalid.map((r) => r.file.original_name).join(", ");
      return fail(`Not submitted. These files are damaged or aren’t the type their name says: ${names}. Remove them and send again.`, 422, {
        invalid: invalid.map((r) => r.file.id),
      });
    }

    const missing = results.filter((r) => r.state === "missing").map((r) => r.file.id);
    if (missing.length) {
      return fail("Some files didn’t finish uploading. Send them again.", 409, { missing });
    }

    const { error } = await db.rpc("finalize_submission", {
      p_submission: draft.id, p_student: student.id, p_verified: draft.files.map((f) => f.id),
    });
    if (error) throw error;
    return NextResponse.json({ publicId: draft.publicId });
  } catch (error) {
    console.error("finalize failed", error);
    return fail("Your files are uploaded, but we couldn’t record the submission. Press “Try again”.", 500);
  }
}
