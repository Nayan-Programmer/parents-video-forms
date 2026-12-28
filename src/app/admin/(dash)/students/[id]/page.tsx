import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Empty, PageHead } from "@/components/admin/page-head";
import { StudentDialog } from "@/components/admin/student-dialogs";
import { SubmissionTable } from "@/components/admin/submission-table";
import { requireAdmin } from "@/lib/auth";
import { classLabel } from "@/lib/format";
import type { StudentRow, SubmissionRow } from "@/lib/types";

export const metadata: Metadata = { title: "Student" };

export default async function StudentPage({ params }: PageProps<"/admin/students/[id]">) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [found, history] = await Promise.all([
    supabase.from("student_overview").select("*").eq("id", id).maybeSingle(),
    supabase.from("submission_overview").select("*").eq("student_id", id).order("submitted_at", { ascending: false }),
  ]);
  if (found.error) throw found.error;
  if (history.error) throw history.error;
  if (!found.data) notFound();
  const s = found.data as StudentRow;

  return (
    <>
      <Link href="/admin/students" className="mb-3 inline-flex items-center gap-1.5 rounded text-base font-medium text-navy-700 hover:underline"><ArrowLeft className="size-4" aria-hidden />All students</Link>
      <PageHead title={s.full_name} note={`${classLabel(s.class_name, s.section)}, Member ID ${s.member_id}`}><StudentDialog student={s} /></PageHead>
      <h2 className="mb-3 text-xl">Submission history</h2>
      {history.data.length
        ? <SubmissionTable rows={history.data as SubmissionRow[]} showStudent={false} />
        : <Empty title="Nothing submitted yet">Work from {s.full_name} will be listed here.</Empty>}
    </>
  );
}
