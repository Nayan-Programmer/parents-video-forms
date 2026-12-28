"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withinLimit } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { findColumns, parseCsv, readClass } from "@/lib/csv";
import { plural } from "@/lib/format";
import { memberIdSchema, studentSchema } from "@/lib/students";
import { removeStoredFiles } from "@/lib/submissions";
import { createServiceClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

const FOREIGN_KEY = "23503";
const DUPLICATE = "23505";
const no = (error: string): ActionResult => ({ ok: false, error });

function unexpected(what: string, error: unknown): ActionResult {
  console.error(what, error);
  return no("That didn’t work just now. Nothing was changed. Try again in a minute.");
}

const refresh = () => revalidatePath("/admin", "layout");

/* --- Sign in and out ------------------------------------------------------ */

export async function signIn(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return no("Enter your email and password.");

  try {
    const service = createServiceClient();
    const allowed = (await withinLimit(service, "login-ip", 20, 900)) && (await withinLimit(service, "login-email", 10, 900, email));
    if (!allowed) return no("Too many attempts. Wait 15 minutes and try again.");

    const supabase = await createSessionClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return error.status && error.status < 500 ? no("The email or password is incorrect.") : unexpected("sign-in failed", error);
    }

    const { data: admin } = await supabase.from("admins").select("is_active").eq("user_id", data.user.id).maybeSingle();
    if (!admin?.is_active) {
      await supabase.auth.signOut();
      return no("This account isn’t set up as portal staff. Ask the portal’s administrator to add you.");
    }
  } catch (error) {
    return unexpected("sign-in failed", error);
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/admin/login");
}

/* --- Submissions ---------------------------------------------------------- */

export async function deleteSubmission(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return no("Submission not found.");

  try {
    const { data, error } = await supabase
      .from("submissions").select("id, submission_files(storage_path)").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return no("This submission has already been deleted.");

    await removeStoredFiles(supabase, data.submission_files.map((f) => f.storage_path));
    const removed = await supabase.from("submissions").delete().eq("id", id).select("id");
    if (removed.error) throw removed.error;
    if (!removed.data.length) return no("This submission has already been deleted.");
  } catch (error) {
    console.error("delete failed", error);
    return no("The submission couldn’t be fully deleted. Try again in a minute.");
  }
  refresh();
  redirect("/admin/submissions");
}

/* --- Activities ----------------------------------------------------------- */

const activityName = z.string().trim().min(2, "Give the activity a name.").max(60, "Keep the name under 60 characters.");

export async function saveActivity(id: string | null, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const name = activityName.safeParse(form.get("name"));
  if (!name.success) return no(name.error.issues[0].message);

  let error;
  if (id) {
    ({ error } = await supabase.from("activities").update({ name: name.data }).eq("id", id));
  } else {
    const { data: last } = await supabase.from("activities").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    ({ error } = await supabase.from("activities").insert({ name: name.data, sort_order: (last?.sort_order ?? 0) + 10 }));
  }
  if (error?.code === DUPLICATE) return no("There is already an activity with this name.");
  if (error) return unexpected("activity not saved", error);
  refresh();
  return { ok: true };
}

export async function setActivityActive(id: string, isActive: boolean): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("activities").update({ is_active: isActive }).eq("id", id);
  if (error) return unexpected("activity not changed", error);
  refresh();
  return { ok: true };
}

export async function moveActivity(id: string, direction: -1 | 1): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const { data: list, error } = await supabase.from("activities").select("id, sort_order").order("sort_order").order("name");
  if (error) return unexpected("activity not moved", error);

  const from = list.findIndex((a) => a.id === id);
  const to = from + direction;
  if (from < 0 || !list[to]) return { ok: true };
  [list[from], list[to]] = [list[to], list[from]];

  // Renumber only what changed
  for (const [i, a] of list.entries()) {
    if (a.sort_order === (i + 1) * 10) continue;
    const result = await supabase.from("activities").update({ sort_order: (i + 1) * 10 }).eq("id", a.id);
    if (result.error) return unexpected("activity not moved", result.error);
  }
  refresh();
  return { ok: true };
}

export async function deleteActivity(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("activities").delete().eq("id", id);
  // The database itself refuses to delete an activity that has work attached
  if (error?.code === FOREIGN_KEY) return no("Work has been submitted, or is being uploaded, for this activity. Disable it instead.");
  if (error) return unexpected("activity not deleted", error);
  refresh();
  return { ok: true };
}

/* --- Students ------------------------------------------------------------- */

export async function saveStudent(id: string | null, form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = studentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return no(parsed.error.issues[0].message);
  const { memberId, name, className, section } = parsed.data;
  const details = { full_name: name, class_name: className, section, on_roster: form.get("onRoster") === "on" };

  // A Member ID is part of the stored file paths, so it stays fixed once created
  const { error } = id
    ? await supabase.from("students").update(details).eq("id", id)
    : await supabase.from("students").insert({ ...details, member_id: memberId });
  if (error?.code === DUPLICATE) return no(`Member ID ${memberId} already belongs to another student.`);
  if (error) return unexpected("student not saved", error);
  refresh();
  return { ok: true };
}

export async function deleteStudent(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("students").delete().eq("id", id);
  if (error?.code === FOREIGN_KEY) return no("This student has submitted work, so the record is kept. Take them off the school list instead.");
  if (error) return unexpected("student not deleted", error);
  refresh();
  return { ok: true };
}

export async function importStudents(form: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return no("Choose a CSV file.");
  if (/\.xlsx?$/i.test(file.name)) return no("This is an Excel workbook. In Excel, use File > Save As > CSV UTF-8, then choose that file.");

  const [header, ...rows] = parseCsv(await file.text());
  if (!header || !rows.length) return no("This file has no student rows.");
  const at = findColumns(header);
  if (at.memberId < 0 || at.name < 0 || at.className < 0) {
    return no("The first row must have the headings Member ID, Name and Class (Section is optional).");
  }

  const problems: string[] = [];
  const students = new Map<string, { member_id: string; full_name: string; class_name: string; section: string | null; on_roster: true }>();
  rows.forEach((row, i) => {
    const line = `Row ${i + 2}`;
    const memberId = memberIdSchema.safeParse(row[at.memberId] ?? "");
    const name = (row[at.name] ?? "").replace(/\s+/g, " ");
    const cls = readClass(row[at.className] ?? "");
    const section = ((at.section >= 0 && row[at.section]) || cls?.section || "").toUpperCase();

    if (!memberId.success) problems.push(`${line}: “${row[at.memberId] ?? ""}” isn’t a valid Member ID`);
    else if (students.has(memberId.data)) problems.push(`${line}: Member ID ${memberId.data} appears twice`);
    else if (name.length < 2 || name.length > 120) problems.push(`${line}: the name is missing or too long`);
    else if (!cls) problems.push(`${line}: class “${row[at.className] ?? ""}” isn’t one of the portal’s classes`);
    else if (section.length > 10) problems.push(`${line}: the section is too long`);
    else students.set(memberId.data, { member_id: memberId.data, full_name: name, class_name: cls.className, section: section || null, on_roster: true });
  });
  if (problems.length) {
    const more = problems.length > 8 ? `\nand ${problems.length - 8} more` : "";
    return no(`Nothing was imported. Fix these rows and try again:\n${problems.slice(0, 8).join("\n")}${more}`);
  }

  const { error } = await supabase.from("students").upsert([...students.values()], { onConflict: "member_id" });
  if (error) return unexpected("import failed", error);
  refresh();
  return { ok: true, message: `${plural(students.size, "student")} added or updated.` };
}
