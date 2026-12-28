"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { formatDateTime } from "@/lib/format";
import { readRecent, type Recent } from "@/lib/recent";

let cache: { raw: string | null; list: Recent[] } = { raw: null, list: [] };
const NONE: Recent[] = [];
function snapshot() {
  let raw: string | null = null;
  try { raw = localStorage.getItem("wv_recent"); } catch { /* storage blocked */ }
  if (raw !== cache.raw) cache = { raw, list: readRecent() };
  return cache.list;
}
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};

export function RecentList() {
  const list = useSyncExternalStore(subscribe, snapshot, () => NONE);
  if (!list.length) return null;

  return (
    <section className="mt-10">
      <h2 className="text-xl">Sent from this device</h2>
      <ul className="panel mt-3 divide-y divide-line overflow-hidden">
        {list.map((r) => (
          <li key={r.publicId}>
            <Link href={`/track?id=${r.publicId}`} className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 py-3 transition-colors hover:bg-navy-50">
              <span className="font-medium">{r.activity}, {r.student}</span>
              <span className="text-base text-quiet">{formatDateTime(r.at)}</span>
              <span className="w-full text-base text-quiet">{r.publicId}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
