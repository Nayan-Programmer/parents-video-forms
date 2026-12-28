import { NextResponse } from "next/server";
import { fail } from "@/lib/api";
import { BUCKET } from "@/lib/config";
import { loadOwnDraft } from "@/lib/drafts";
import { env } from "@/lib/env";

/** Large uploads go to Supabase's direct storage address, which is faster than the API gateway. */
function uploadEndpoint() {
  const url = new URL(env.supabaseUrl);
  if (url.hostname.endsWith(".supabase.co")) {
    url.hostname = url.hostname.replace(".supabase.co", ".storage.supabase.co");
  }
  return `${url.origin}/storage/v1/upload/resumable/sign`;
}

/**
 * Step 2 of 3: a one-file upload pass, valid for two hours. The file then goes
 * straight from the phone to private storage in resumable 6 MB pieces.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/submissions/[id]/sign">) {
  try {
    const loaded = await loadOwnDraft(request, (await params).id);
    if (loaded.response) return loaded.response;
    if (loaded.draft.submitted) return fail("This work has already been submitted.", 409);

    const { fileId } = await request.json().catch(() => ({}));
    const file = loaded.draft.files.find((f) => f.id === fileId);
    if (!file) return fail("File not found.", 404);

    const { data, error } = await loaded.db.storage.from(BUCKET).createSignedUploadUrl(file.storage_path);
    if (error) {
      // The file is already there: an earlier try finished but its reply was lost
      if (/exists|duplicate/i.test(error.message)) return NextResponse.json({ done: true });
      throw error;
    }
    return NextResponse.json({
      endpoint: uploadEndpoint(), token: data.token, bucket: BUCKET, path: file.storage_path, mime: file.mime_type,
    });
  } catch (error) {
    console.error("sign failed", error);
    return fail("We couldn’t prepare this upload. Try again.", 500);
  }
}
