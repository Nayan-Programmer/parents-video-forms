import { Check } from "lucide-react";
import { SCHOOL } from "@/lib/config";
import { formatBytes } from "@/lib/file-types";
import { classLabel, formatDateTime, plural } from "@/lib/format";
import type { PublicSubmission } from "@/lib/submissions";
import { CopyButton } from "./copy-button";
import { KindIcon } from "./ui";

/** The acknowledgement slip parents used to get on paper: shown on success and when tracking. */
export function Slip({ submission: s, maskMemberId = false }: { submission: PublicSubmission; maskMemberId?: boolean }) {
  const memberId = maskMemberId ? `${"•".repeat(Math.max(2, s.memberId.length - 3))}${s.memberId.slice(-3)}` : s.memberId;
  const rows: [string, string][] = [
    ["Student", s.studentName],
    ["Member ID", memberId],
    ["Class", classLabel(s.className, s.section)],
    ["Activity", s.activity],
    ["Submitted", formatDateTime(s.submittedAt)],
  ];

  return (
    <article className="drop-shadow-[0_12px_28px_rgb(16_35_76/0.14)]">
      <div className="perforated overflow-hidden rounded-t-2xl bg-white pb-9">
        <div className="flex items-start justify-between gap-4 bg-navy-900 px-5 py-4 text-white sm:px-7">
          <div className="leading-snug">
            <p className="font-semibold">Acknowledgement slip</p>
            <p className="text-base text-navy-200">{SCHOOL.name}, {SCHOOL.city}</p>
          </div>
        </div>

        <div className="relative px-5 pt-6 sm:px-7">
          <div className="absolute right-5 top-5 grid size-20 animate-stamp place-items-center rounded-full border-3 border-double border-gold-500 text-center text-gold-600 sm:right-7 sm:size-24" aria-hidden>
            <span className="leading-none">
              <Check className="mx-auto size-7 sm:size-9" strokeWidth={2.5} />
              <span className="text-sm font-semibold">Received</span>
            </span>
          </div>

          <p className="text-base text-quiet">Submission ID</p>
          <p className="mt-0.5 select-all pr-24 text-[1.375rem] font-semibold leading-tight tracking-wide text-navy-900 sm:text-3xl" data-testid="submission-id">{s.publicId}</p>
          <div className="mt-3"><CopyButton value={s.publicId} /></div>

          <dl className="mt-6 grid gap-x-6 border-t border-line sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-line py-2.5 sm:block">
                <dt className="text-base text-quiet">{label}</dt>
                <dd className="text-right font-medium break-words sm:text-left">{value}</dd>
              </div>
            ))}
          </dl>
          {s.note && <p className="border-b border-line py-3 whitespace-pre-wrap break-words"><span className="block text-base text-quiet">Your note</span>{s.note}</p>}

          <h3 className="mt-5 mb-1 text-lg">{plural(s.files.length, "file")} received</h3>
          <ul>
            {s.files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 py-2">
                <KindIcon kind={f.kind} />
                <span className="min-w-0 flex-1 font-medium break-words">{f.original_name}</span>
                <span className="text-base whitespace-nowrap text-quiet">{formatBytes(f.size_bytes)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}
