import Link from "next/link";
import { PageHead, Empty } from "@/components/admin/page-head";
import { SubmissionTable } from "@/components/admin/submission-table";
import { requireAdmin } from "@/lib/auth";
import { CLASSES } from "@/lib/config";
import { formatBytes } from "@/lib/file-types";
import { formatCount, plural } from "@/lib/format";
import type { DashboardStats, SubmissionRow } from "@/lib/types";

function Bars({ title, rows }: { title: string; rows: { label: string; count: number; note?: string; href: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="mb-3 text-xl">{title}</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.label}>
            <Link href={r.href} title={r.note} className="group grid grid-cols-[8.5rem_1fr_2.5rem] items-center gap-3 rounded-md py-1.5 hover:bg-navy-50">
              <span className="truncate" title={r.label}>{r.label}</span>
              <span className="h-4 rounded-r bg-navy-50">
                <span className="block h-full rounded-r bg-navy-700 transition-colors group-hover:bg-navy-900" style={{ width: `${(r.count / max) * 100}%` }} />
              </span>
              <span className="text-right font-semibold tabular-nums">{formatCount(r.count)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function DashboardPage() {
  const { supabase } = await requireAdmin();
  const [statsResult, latest] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.from("submission_overview").select("*").order("submitted_at", { ascending: false }).limit(5),
  ]);
  if (statsResult.error) throw statsResult.error;
  if (latest.error) throw latest.error;
  const stats = statsResult.data as DashboardStats;

  const classes = [...CLASSES, ...stats.by_class.map((c) => c.name).filter((n) => !(CLASSES as readonly string[]).includes(n))];
  const figures = [
    ["Students who submitted", formatCount(stats.students), stats.roster ? `of ${formatCount(stats.roster)} on the school list` : "No school list imported yet"],
    ["Submissions", formatCount(stats.submissions), "Completed only"],
    ["Files received", formatCount(stats.files), `${formatBytes(stats.bytes)} stored`],
  ];

  return (
    <>
      <PageHead title="Dashboard" />
      <dl className="panel grid divide-line overflow-hidden border-t-4 border-t-gold-500 max-sm:divide-y sm:grid-cols-3 sm:divide-x">
        {figures.map(([label, value, note]) => (
          <div key={label} className="flex flex-col p-5 sm:p-6">
            <dt className="font-medium text-quiet">{label}</dt>
            <dd className="mt-1 text-4xl font-semibold text-navy-900">{value}</dd>
            <dd className="mt-1 text-base text-quiet">{note}</dd>
          </div>
        ))}
      </dl>

      {stats.submissions === 0 ? (
        <div className="mt-6">
          <Empty title="No submissions yet">
            Share the portal link with parents. Their work will appear here as soon as it arrives.
            {!stats.roster && <> To accept only your own students, <Link href="/admin/students" className="font-medium text-navy-700 underline underline-offset-4">import the school list</Link> first.</>}
          </Empty>
        </div>
      ) : (
        <>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            <Bars title="By activity" rows={stats.by_activity.map((a) => ({ label: a.name, count: a.count, href: `/admin/submissions?activity=${a.id}` }))} />
            <Bars title="By class" rows={classes.map((name) => {
              const c = stats.by_class.find((x) => x.name === name);
              return { label: name, count: c?.count ?? 0, note: `${plural(c?.students ?? 0, "student")}`, href: `/admin/submissions?class=${encodeURIComponent(name)}` };
            })} />
          </div>
          <div className="mt-8 mb-3 flex items-baseline justify-between gap-4">
            <h2 className="text-xl">Latest submissions</h2>
            <Link href="/admin/submissions" className="font-medium text-navy-700 underline underline-offset-4">See all</Link>
          </div>
          <SubmissionTable rows={latest.data as SubmissionRow[]} />
        </>
      )}
    </>
  );
}
