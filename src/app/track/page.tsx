import type { Metadata } from "next";
import { Search } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/brand";
import { RecentList } from "@/components/recent-list";
import { Slip } from "@/components/slip";
import { ErrorNote } from "@/components/ui";
import { withinLimit } from "@/lib/api";
import { findSubmission, normalisePublicId, type PublicSubmission } from "@/lib/submissions";
import { createServiceClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Track submission" };

async function lookUp(typed: string): Promise<{ submission?: PublicSubmission; error?: string }> {
  const publicId = normalisePublicId(typed);
  if (!publicId) return { error: "That isn’t a full submission ID. It looks like WV-7K3M-Q9TX-2BHC." };

  const db = createServiceClient();
  if (!(await withinLimit(db, "track-ip", 60, 600))) {
    return { error: "Too many searches. Wait 10 minutes and try again." };
  }
  const submission = await findSubmission(db, publicId);
  return submission
    ? { submission }
    : { error: `No submission found for ${publicId}. Check each letter and number. If the upload didn’t finish, the work wasn’t submitted.` };
}

export default async function TrackPage({ searchParams }: PageProps<"/track">) {
  const typed = String((await searchParams).id ?? "").slice(0, 60);
  const { submission, error } = typed ? await lookUp(typed) : {};

  return (
    <>
      <SiteHeader active="track" />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-3xl sm:text-4xl">Track a submission</h1>
        <form action="/track" className="panel mt-6 p-5 sm:p-6">
          <label htmlFor="id" className="mb-1.5 block font-medium text-navy-900">Submission ID</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input id="id" name="id" key={typed} defaultValue={typed} required className="field uppercase" placeholder="WV-7K3M-Q9TX-2BHC" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
            <button className="btn btn-primary shrink-0"><Search className="size-5" aria-hidden />Find submission</button>
          </div>
        </form>
        {error && <div className="mt-5"><ErrorNote>{error}</ErrorNote></div>}
        {submission && <div className="mt-8"><Slip submission={submission} maskMemberId /></div>}
        <RecentList />
      </main>
      <SiteFooter />
    </>
  );
}
