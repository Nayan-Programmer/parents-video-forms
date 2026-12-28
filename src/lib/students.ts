import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CLASSES } from "./config";
import { env } from "./env";
import type { ParentStudent } from "./types";

export const memberIdSchema = z
  .string()
  .transform((v) => v.toUpperCase().replace(/\s+/g, ""))
  .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9_-]{1,31}$/, "Use the Member ID printed on the ID card: letters, numbers and dashes only."));

export const studentSchema = z.object({
  memberId: memberIdSchema,
  name: z.string().transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(2, "Enter the student’s name.").max(120, "That name is too long.")),
  className: z.enum(CLASSES, { error: "Choose a class." }),
  section: z.string().optional().transform((v) => v?.trim().toUpperCase() || null)
    .pipe(z.string().max(10, "Section is too long.").regex(/^[A-Z0-9 -]+$/, "Use letters or numbers for the section.").nullable()),
});

const words = (name: string) =>
  name.toLowerCase().normalize("NFC").split(/[^\p{L}\p{M}]+/u).filter((w) => w.length > 1);

/** "Aarav Shah" matches "Shah Aarav" and "Aarav R. Shah"; one shared surname is not enough. */
export function sameName(a: string, b: string) {
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  if (!short.length || !short.every((w) => long.includes(w))) return false;
  return short.length >= 2 || long.length === 1;
}

const MISMATCH =
  "These details don’t match the school’s records. Check the Member ID, the full name and the class, or ask the class teacher.";

/**
 * Checks what a parent typed against the students table.
 * With a school list loaded, only listed students get through. Until then, the
 * first submission creates the student, and later ones must use the same name.
 */
export async function verifyStudent(
  db: SupabaseClient, input: z.output<typeof studentSchema>,
): Promise<{ student: ParentStudent } | { error: string }> {
  const { data: existing, error } = await db
    .from("students").select("id, member_id, full_name, class_name, section, on_roster")
    .eq("member_id", input.memberId).maybeSingle();
  if (error) throw error;

  let row = existing;
  if (!row?.on_roster) {
    let listRequired = env.strictRoster;
    if (!listRequired) {
      const roster = await db.from("students").select("id").eq("on_roster", true).limit(1);
      if (roster.error) throw roster.error;
      listRequired = roster.data.length > 0;
    }
    if (listRequired) return { error: MISMATCH };
  }

  if (row) {
    if (row.class_name !== input.className || !sameName(row.full_name, input.name)) return { error: MISMATCH };
  } else {
    const created = await db.from("students")
      .insert({ member_id: input.memberId, full_name: input.name, class_name: input.className, section: input.section })
      .select("id, member_id, full_name, class_name, section, on_roster").single();
    // Someone else added the same Member ID a moment ago: check against that record
    if (created.error?.code === "23505") return verifyStudent(db, input);
    if (created.error) throw created.error;
    row = created.data;
  }

  return {
    student: {
      id: row.id, memberId: row.member_id, name: row.full_name, className: row.class_name, section: row.section,
    },
  };
}
