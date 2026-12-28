import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, isSameOrigin, withinLimit } from "@/lib/api";
import { MAX_FILES, MAX_NOTE } from "@/lib/config";
import { checkFile, typeOf } from "@/lib/file-types";
import { getParentStudent } from "@/lib/parent-session";
import { newPublicId, storagePath } from "@/lib/submissions";
import { createServiceClient } from "@/lib/supabase/admin";

const schema = z.object({
  activityId: z.uuid({ error: "Choose an activity." }),
  note: z.string().max(MAX_NOTE).optional().default(""),
  files: z
    .array(z.object({ name: z.string().min(1).max(255), size: z.number().int() }))
    .min(1, "Add at least one file.")
    .max(MAX_FILES, `Send up to ${MAX_FILES} files at a time.`),
});

/** Step 1 of 3: check everything and open a draft. Nothing counts as submitted yet. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail("Request blocked.", 403);

  const student = await getParentStudent();
  if (!student) return fail("Your session has ended. Enter the student’s details again.", 401);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0].message, 422);
  const { activityId, note, files } = parsed.data;

  for (const file of files) {
    const problem = checkFile(file.name, file.size);
    if (problem) return fail(`${file.name}: ${problem}`, 422);
  }

  try {
    const db = createServiceClient();
    const allowed =
      (await withinLimit(db, "draft-student", 40, 3600, student.id)) &&
      (await withinLimit(db, "draft-ip", 120, 3600));
    if (!allowed) return fail("Too many submissions in the last hour. Please try again later.", 429);

    const publicId = newPublicId();
    const rows = files.map((file, i) => {
      const type = typeOf(file.name)!;
      return {
        id: randomUUID(),
        position: i + 1,
        original_name: file.name,
        storage_path: storagePath(student.memberId, publicId, i + 1, file.name),
        mime_type: type.mime,
        kind: type.kind,
        size_bytes: file.size,
      };
    });

    const { data: id, error } = await db.rpc("create_submission_draft", {
      p_public_id: publicId, p_student: student.id, p_activity: activityId, p_note: note, p_files: rows,
    });
    if (error?.message.includes("ACTIVITY_CLOSED")) {
      return fail("This activity is no longer open. Refresh the page and choose another.", 409);
    }
    if (error?.message.includes("STUDENT_NOT_FOUND")) {
      return fail("Your session has ended. Enter the student’s details again.", 401);
    }
    if (error) throw error;

    return NextResponse.json({ id, fileIds: rows.map((r) => r.id) });
  } catch (error) {
    console.error("draft failed", error);
    return fail("We couldn’t start the upload just now. Try again in a minute.", 500);
  }
}
