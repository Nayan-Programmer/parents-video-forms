"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, LayoutDashboard, ListChecks, Users } from "lucide-react";

const LINKS = [
  { href: "/admin", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/admin/submissions", label: "Submissions", Icon: Inbox },
  { href: "/admin/students", label: "Students", Icon: Users },
  { href: "/admin/activities", label: "Activities", Icon: ListChecks },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex overflow-x-auto px-2 pb-2 sm:gap-1 lg:flex-col lg:px-3 lg:pb-0">
      {LINKS.map(({ href, label, Icon }) => {
        const on = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined}
            className="flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-base font-medium sm:px-3 sm:text-[1.0625rem] text-navy-200 transition-colors hover:bg-navy-800 hover:text-white aria-[current=page]:bg-navy-800 aria-[current=page]:text-white">
            <Icon className={`hidden size-5 sm:block ${on ? "text-gold-300" : ""}`} aria-hidden />{label}
          </Link>
        );
      })}
    </nav>
  );
}
