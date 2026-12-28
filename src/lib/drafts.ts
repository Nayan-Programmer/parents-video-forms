import "server-only";
import { z } from "zod";
import { fail, isSameOrigin } from "./api";
import { getParentStudent } from "./parent-session";
import { createServiceClient } from "./supabase/admin";
import type { FileRow } from "./types";

/**
 * Loads a submission for the parent who started it. The student comes from the
 * signed cookie, so one family can never touch another student's draft.
 */
export async function loadOwnDraft(request: Request, id: string) {
  if (!isSameOrigin(request)) return { response: fail("Request blocked.", 403) };

  const student = await getParentStudent();
  if (!student) {
    return { response: fail("Your session has ended. Enter the student’s details again.", 401) };
  }
  if (!z.uuid().safeParse(id).success) return { response: fail("Submission not found.", 404) };

  const db = createServiceClient();
  const { data, error } = await db
    .from("submissions")
    .select("id, public_id, status, submission_files(id, original_name, storage_path, mime_type, kind, size_bytes)")
    .eq("id", id).eq("student_id", student.id).maybeSingle();
  if (error) throw error;
  if (!data) return { response: fail("Submission not found.", 404) };

  return {
    db, student,
    draft: {
      id: data.id as string,
      publicId: data.public_id as string,
      submitted: data.status === "submitted",
      files: data.submission_files as FileRow[],
    },
  };
}
