import Link from "next/link";
import { classLabel, formatDateTime, plural } from "@/lib/format";
import { formatBytes } from "@/lib/file-types";
import type { SubmissionRow } from "@/lib/types";

export function SubmissionTable({ rows, showStudent = true }: { rows: SubmissionRow[]; showStudent?: boolean }) {
  return (
    <div className="panel overflow-hidden">
      <table className="w-full text-left max-md:block">
        <thead className="border-b border-line bg-navy-50 text-base text-quiet max-md:sr-only">
          <tr>
            {showStudent && <th className="px-5 py-3 font-medium">Student</th>}
            {showStudent && <th className="px-3 py-3 font-medium">Class</th>}
            <th className="px-3 py-3 font-medium first:pl-5">Activity</th>
            <th className="px-3 py-3 font-medium">Files</th>
            <th className="px-3 py-3 font-medium">Submitted</th>
            <th className="px-5 py-3 font-medium">Submission ID</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line max-md:block">
          {rows.map((r) => {
            const href = `/admin/submissions/${r.id}`;
            return (
              <tr key={r.id} className="relative transition-colors hover:bg-navy-50 max-md:block max-md:px-4 max-md:py-3.5">
                {showStudent && (
                  <td className="px-5 py-3 max-md:block max-md:p-0">
                    <Link href={href} className="font-semibold text-navy-900 after:absolute after:inset-0">{r.student_name}</Link>
                    <span className="block text-base text-quiet">{r.member_id}<span className="md:hidden">, {classLabel(r.class_name, r.section)}</span></span>
                  </td>
                )}
                {showStudent && <td className="px-3 py-3 whitespace-nowrap max-md:hidden">{classLabel(r.class_name, r.section)}</td>}
                <td className="px-3 py-3 font-medium first:pl-5 max-md:block max-md:p-0 max-md:pt-1">
                  {showStudent ? r.activity_name : <Link href={href} className="font-semibold text-navy-900 after:absolute after:inset-0">{r.activity_name}</Link>}
                </td>
                <td className="px-3 py-3 max-md:block max-md:p-0">
                  {plural(r.file_count, "file")}<span className="text-base text-quiet md:block"><span className="md:hidden">, </span>{formatBytes(r.total_bytes)}</span>
                </td>
                <td className="px-3 py-3 max-md:block max-md:p-0 max-md:text-base max-md:text-quiet">{formatDateTime(r.submitted_at)}</td>
                <td className="px-5 py-3 text-base whitespace-nowrap text-quiet max-md:block max-md:p-0">{r.public_id}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
