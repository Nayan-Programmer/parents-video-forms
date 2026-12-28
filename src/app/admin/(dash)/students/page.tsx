import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Empty, PageHead } from "@/components/admin/page-head";
import { Pager } from "@/components/admin/pager";
import { ImportDialog, StudentDialog } from "@/components/admin/student-dialogs";
import { requireAdmin } from "@/lib/auth";
import { CLASSES } from "@/lib/config";
import { classLabel, formatDate, plural } from "@/lib/format";
import { containsAny, pageRange, param } from "@/lib/search";
import type { StudentRow } from "@/lib/types";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const filters = { q: param(params, "q"), class: param(params, "class"), work: param(params, "work") };
  const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  const { page, from, to } = pageRange(params);

  let query = supabase.from("student_overview").select("*", { count: "exact" });
  if (filters.q) query = query.or(containsAny(["member_id", "full_name"], filters.q));
  if (filters.class) query = query.eq("class_name", filters.class);
  if (filters.work === "yes") query = query.gt("submission_count", 0);
  if (filters.work === "no") query = query.eq("submission_count", 0);

  const [result, roster] = await Promise.all([
    query.order("full_name").order("id").range(from, to),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("on_roster", true),
  ]);
  if (roster.error) throw roster.error;
  if (result.error && result.error.code !== "PGRST103") throw result.error;
  const rows = (result.data ?? []) as StudentRow[];
  const total = result.count ?? 0;
  const filtered = Object.keys(active).length > 0;
  const listed = roster.count ?? 0;

  return (
    <>
      <PageHead title="Students" note={`${plural(total, "student")}${filtered ? " match" : ""}`}>
        <StudentDialog />
        <ImportDialog firstImport={listed === 0} />
      </PageHead>

      {listed === 0 && (
        <p className="mb-5 rounded-lg border-l-4 border-gold-500 bg-gold-100 px-4 py-3">
          <strong>Member IDs aren’t being checked yet.</strong> Anyone with the link can submit under any ID until you import the school list.
        </p>
      )}

      <form key={JSON.stringify(filters)} className="panel mb-5 grid grid-cols-2 gap-3 p-4 sm:grid-cols-[1fr_11rem_13rem_auto] sm:items-end lg:p-5">
        <label className="text-base font-medium max-sm:col-span-2">Member ID or name<input name="q" type="search" defaultValue={filters.q} className="field field-sm mt-1" /></label>
        <label className="text-base font-medium">Class
          <select name="class" defaultValue={filters.class} className="field field-sm mt-1"><option value="">All classes</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label className="text-base font-medium">Work
          <select name="work" defaultValue={filters.work} className="field field-sm mt-1"><option value="">All students</option><option value="yes">Has submitted</option><option value="no">Nothing submitted yet</option></select>
        </label>
        <div className="flex gap-2.5 max-sm:col-span-2">
          <button className="btn btn-primary btn-sm"><Search className="size-4" aria-hidden />Search</button>
          {filtered && <Link href="/admin/students" className="btn btn-ghost btn-sm">Clear</Link>}
        </div>
      </form>

      {rows.length ? (
        <ul className="panel divide-y divide-line overflow-hidden">
          {rows.map((s) => (
            <li key={s.id} className="relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-navy-50 sm:px-5">
              <div className="min-w-0 flex-1 md:grid md:grid-cols-[2fr_1fr_2fr] md:items-center md:gap-4">
                <div className="min-w-0">
                  <Link href={`/admin/students/${s.id}`} className="font-semibold break-words text-navy-900 after:absolute after:inset-0">{s.full_name}</Link>
                  <p className="text-base text-quiet">{s.member_id}{listed > 0 && !s.on_roster && <span className="text-gold-600">, not on the school list</span>}</p>
                </div>
                <p>{classLabel(s.class_name, s.section)}</p>
                <p className={s.submission_count ? "" : "text-quiet"}>
                  {s.submission_count ? `${plural(s.submission_count, "submission")}, last ${formatDate(s.last_submitted_at!)}` : "Nothing submitted yet"}
                </p>
              </div>
              <StudentDialog student={s} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty title={filtered ? "No students match" : "No students yet"}>
          {filtered ? "Try a shorter name, or clear a filter." : "Import the school list, so only your students can submit work."}
        </Empty>
      )}
      <Pager path="/admin/students" params={active} page={page} total={total} />
    </>
  );
}
