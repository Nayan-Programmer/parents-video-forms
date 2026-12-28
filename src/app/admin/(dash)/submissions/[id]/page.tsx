import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FileGallery, type GalleryFile } from "@/components/admin/file-gallery";
import { PageHead } from "@/components/admin/page-head";
import { DeleteSubmission, DownloadAll } from "@/components/admin/submission-actions";
import { CopyButton } from "@/components/copy-button";
import { requireAdmin } from "@/lib/auth";
import { BUCKET } from "@/lib/config";
import { classLabel, formatDateTime, plural } from "@/lib/format";
import type { FileRow, SubmissionRow } from "@/lib/types";

export const metadata: Metadata = { title: "Submission" };

const LINK_SECONDS = 2 * 60 * 60;

export default async function SubmissionPage({ params }: PageProps<"/admin/submissions/[id]">) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [found, fileResult] = await Promise.all([
    supabase.from("submission_overview").select("*").eq("id", id).maybeSingle(),
    supabase.from("submission_files").select("id, original_name, storage_path, mime_type, kind, size_bytes").eq("submission_id", id).order("position"),
  ]);
  if (found.error) throw found.error;
  if (fileResult.error) throw fileResult.error;
  if (!found.data) notFound();
  const s = found.data as SubmissionRow;
  const files = fileResult.data as FileRow[];

  // The bucket is private: these links are signed for this admin and expire
  const { data: signed, error } = await supabase.storage.from(BUCKET).createSignedUrls(files.map((f) => f.storage_path), LINK_SECONDS);
  if (error) throw error;
  const urls = new Map(signed.map((u) => [u.path, u.signedUrl]));

  const gallery: GalleryFile[] = [];
  const lost: string[] = [];
  for (const f of files) {
    const url = urls.get(f.storage_path);
    if (!url) { lost.push(f.original_name); continue; }
    gallery.push({ id: f.id, name: f.original_name, kind: f.kind, size: f.size_bytes, url, downloadUrl: `${url}&download=${encodeURIComponent(f.original_name)}` });
  }

  const details: [string, React.ReactNode][] = [
    ["Student", <Link key="s" href={`/admin/students/${s.student_id}`} className="text-navy-700 underline underline-offset-4">{s.student_name}</Link>],
    ["Member ID", s.member_id],
    ["Class", classLabel(s.class_name, s.section)],
    ["Submitted", formatDateTime(s.submitted_at)],
  ];
  const zipName = `${[s.member_id, s.student_name, s.activity_name].join(" ").replace(/[^\p{L}\p{M}\p{N} -]/gu, "").replace(/\s+/g, " ")}.zip`;

  return (
    <>
      <Link href="/admin/submissions" className="mb-3 inline-flex items-center gap-1.5 rounded text-base font-medium text-navy-700 hover:underline"><ArrowLeft className="size-4" aria-hidden />All submissions</Link>
      <PageHead title={`${s.activity_name}, ${s.student_name}`}>
        {gallery.length > 0 && <DownloadAll files={gallery} zipName={zipName} />}
        <DeleteSubmission id={s.id} student={s.student_name} activity={s.activity_name} fileCount={files.length} />
      </PageHead>

      <section className="panel mb-8 p-5 sm:p-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
          {details.map(([label, value]) => <div key={label}><dt className="text-base text-quiet">{label}</dt><dd className="font-medium break-words">{value}</dd></div>)}
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <span className="text-quiet">Submission ID</span><span className="font-semibold">{s.public_id}</span><CopyButton value={s.public_id} />
        </div>
        {s.note && <div className="mt-4 border-t border-line pt-4"><p className="text-base text-quiet">Note from the parent</p><p className="mt-0.5 max-w-prose whitespace-pre-wrap break-words">{s.note}</p></div>}
      </section>

      <h2 className="mb-3 text-xl">{plural(files.length, "file")}</h2>
      {lost.length > 0 && <p role="alert" className="mb-4 rounded-lg bg-bad-soft px-4 py-3 text-bad">Missing from storage: {lost.join(", ")}</p>}
      <FileGallery files={gallery} />
    </>
  );
}
