import type { Metadata } from "next";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { AdminNav } from "@/components/admin/nav";
import { Mark } from "@/components/brand";
import { SCHOOL } from "@/lib/config";
import { requireAdmin } from "@/lib/auth";
import { signOut } from "../actions";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Portal admin" } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[16rem_1fr]">
      <aside className="bg-navy-950 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-5 lg:py-6">
          <Link href="/admin" className="flex min-w-0 items-center gap-3 rounded-md lg:block">
            <Mark className="size-10 shrink-0" />
            <span className="leading-tight lg:mt-3 lg:block">
              <span className="block font-semibold">{SCHOOL.portal}</span>
              <span className="hidden text-base text-navy-200 lg:mt-1 lg:block">{SCHOOL.name}, {SCHOOL.city}</span>
            </span>
          </Link>
          <form action={signOut} className="lg:hidden">
            <button className="grid size-10 place-items-center rounded-lg text-navy-200 hover:bg-navy-800" aria-label="Sign out"><LogOut className="size-5" aria-hidden /></button>
          </form>
        </div>
        <AdminNav />
        <div className="mt-auto hidden border-t border-navy-800 p-5 lg:block">
          <p className="truncate font-medium">{admin.name}</p>
          <p className="truncate text-base text-navy-200">{admin.email}</p>
          <form action={signOut}>
            <button className="mt-3 flex items-center gap-2 rounded-md text-base text-navy-200 hover:text-white"><LogOut className="size-4" aria-hidden />Sign out</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-9"><div className="mx-auto max-w-6xl">{children}</div></main>
    </div>
  );
}
