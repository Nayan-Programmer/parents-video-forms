import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/brand";
import { Slip } from "@/components/slip";
import { getParentStudent } from "@/lib/parent-session";
import { findSubmission, normalisePublicId } from "@/lib/submissions";
import { createServiceClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Work submitted" };

export default async function SuccessPage({ searchParams }: PageProps<"/submit/success">) {
  const { id } = await searchParams;
  const publicId = normalisePublicId(String(id ?? ""));
  if (!publicId) redirect("/");

  // Read back from the database, so this page can only appear for work that was really saved
  const student = await getParentStudent();
  const submission = student && (await findSubmission(createServiceClient(), publicId));
  if (!submission || submission.studentId !== student.id) redirect(`/track?id=${publicId}`);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-3xl sm:text-4xl">The school has received your work</h1>
        <p className="mt-2 mb-7 text-lg text-quiet">Keep the submission ID. You can use it to look up this slip at any time.</p>
        <Slip submission={submission} />
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/" className="btn btn-primary">Submit another activity</Link>
          <Link href="/track" className="btn btn-secondary">Track submissions</Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
