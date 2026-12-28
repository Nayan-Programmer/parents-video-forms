import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZE } from "@/lib/config";

export function Pager({ path, params, page, total }: { path: string; params: Record<string, string>; page: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1) return null;
  const href = (p: number) => `${path}?${new URLSearchParams({ ...params, page: String(p) })}`;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
      {page > 1 ? <Link href={href(page - 1)} className="btn btn-secondary btn-sm"><ChevronLeft className="size-4" aria-hidden />Previous</Link> : <span />}
      <span className="text-base text-quiet">Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className="btn btn-secondary btn-sm">Next<ChevronRight className="size-4" aria-hidden /></Link> : <span />}
    </nav>
  );
}
