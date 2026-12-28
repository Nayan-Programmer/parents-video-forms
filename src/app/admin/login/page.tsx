import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { Mark } from "@/components/brand";
import { getAdmin } from "@/lib/auth";
import { SCHOOL } from "@/lib/config";

export const metadata: Metadata = { title: "Staff sign-in" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="grid min-h-dvh place-items-center bg-navy-950 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3.5 text-white">
          <Mark className="size-12 shrink-0" />
          <p className="leading-tight"><span className="block font-semibold">{SCHOOL.name}</span><span className="text-base text-navy-200">{SCHOOL.city}</span></p>
        </div>
        <div className="rounded-2xl border-t-4 border-gold-500 bg-white p-6 sm:p-8">
          <h1 className="mb-6 text-2xl">Staff sign-in</h1>
          <LoginForm />
        </div>
        <Link href="/" className="mt-5 inline-block text-navy-200 underline-offset-4 hover:text-white hover:underline">Go to the parent page</Link>
      </div>
    </main>
  );
}
