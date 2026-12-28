import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Empty, PageHead } from "@/components/admin/page-head";
import { Pager } from "@/components/admin/pager";
import { SubmissionTable } from "@/components/admin/submission-table";
import { requireAdmin } from "@/lib/auth";
import { CLASSES } from "@/lib/config";
import { plural } from "@/lib/format";
import { containsAny, dayStart, isDate, nextDayStart, pageRange, param } from "@/lib/search";
import type { SubmissionRow } from "@/lib/types";

export const metadata: Metadata = { title: "Submissions" };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function SubmissionsPage({ searchParams }: PageProps<"/admin/submissions">) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const filters = {
    q: param(params, "q"), class: param(params, "class"), activity: param(params, "activity"),
    from: param(params, "from"), to: param(params, "to"),
  };
  const active = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  const { page, from, to } = pageRange(params);

  let query = supabase.from("submission_overview").select("*", { count: "exact" });
  if (filters.q) query = query.or(containsAny(["member_id", "student_name", "public_id"], filters.q));
  if (filters.class) query = query.eq("class_name", filters.class);
  if (UUID.test(filters.activity)) query = query.eq("activity_id", filters.activity);
  if (isDate(filters.from)) query = query.gte("submitted_at", dayStart(filters.from));
  if (isDate(filters.to)) query = query.lt("submitted_at", nextDayStart(filters.to));

  const [result, activities] = await Promise.all([
    query.order("submitted_at", { ascending: false }).order("id").range(from, to),
    supabase.from("activities").select("id, name").order("sort_order"),
  ]);
  if (activities.error) throw activities.error;
  // PGRST103: the page number is past the end, for example after a deletion
  if (result.error && result.error.code !== "PGRST103") throw result.error;
  const rows = (result.data ?? []) as SubmissionRow[];
  const total = result.count ?? 0;
  const filtered = Object.keys(active).length > 0;

  return (
    <>
      <PageHead title="Submissions" note={`${plural(total, "submission")}${filtered ? " match these filters" : ""}`} />

      <form key={JSON.stringify(filters)} className="panel mb-5 grid grid-cols-2 gap-3 p-4 lg:grid-cols-6 lg:p-5">
        <label className="min-w-0 text-base font-medium col-span-2">Member ID or student name
          <input name="q" type="search" defaultValue={filters.q} className="field field-sm mt-1" />
        </label>
        <label className="min-w-0 text-base font-medium">Class
          <select name="class" defaultValue={filters.class} className="field field-sm mt-1">
            <option value="">All classes</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-base font-medium">Activity
          <select name="activity" defaultValue={filters.activity} className="field field-sm mt-1">
            <option value="">All activities</option>{activities.data.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-base font-medium">From
          <input name="from" type="date" defaultValue={filters.from} className="field field-sm mt-1" />
        </label>
        <label className="min-w-0 text-base font-medium">To
          <input name="to" type="date" defaultValue={filters.to} className="field field-sm mt-1" />
        </label>
        <div className="flex col-span-2 gap-2.5 lg:col-span-6">
          <button className="btn btn-primary btn-sm"><Search className="size-4" aria-hidden />Search</button>
          {filtered && <Link href="/admin/submissions" className="btn btn-ghost btn-sm">Clear filters</Link>}
        </div>
      </form>

      {rows.length ? <SubmissionTable rows={rows} /> : (
        <Empty title={filtered ? "Nothing matches these filters" : page > 1 ? "Nothing on this page" : "No submissions yet"}>
          {filtered ? "Try a shorter name, or clear a filter." : page > 1 ? <Link href="/admin/submissions" className="underline underline-offset-4">Go to the first page</Link> : "Work appears here as soon as a parent finishes submitting."}
        </Empty>
      )}
      <Pager path="/admin/submissions" params={active} page={page} total={total} />
    </>
  );
}
