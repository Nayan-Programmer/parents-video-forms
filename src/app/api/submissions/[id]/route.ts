import { NextResponse } from "next/server";
import { fail } from "@/lib/api";
import { loadOwnDraft } from "@/lib/drafts";
import { removeStoredFiles } from "@/lib/submissions";

/** Cancels an unfinished upload. Submitted work can only be deleted by the school. */
export async function DELETE(request: Request, { params }: RouteContext<"/api/submissions/[id]">) {
  try {
    const loaded = await loadOwnDraft(request, (await params).id);
    if (loaded.response) return loaded.response;
    const { db, draft } = loaded;
    if (draft.submitted) return fail("This work has already been submitted.", 409);

    await removeStoredFiles(db, draft.files.map((f) => f.storage_path));
    const { error } = await db.from("submissions").delete().eq("id", draft.id).eq("status", "uploading");
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("cancel failed", error);
    return fail("Couldn’t cancel the upload.", 500);
  }
}
