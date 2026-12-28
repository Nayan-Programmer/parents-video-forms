import Link from "next/link";
import { SCHOOL } from "@/lib/config";

/**
 * A neutral diya-and-book mark. To use the official school logo, put it in
 * /public (for example logo.png) and return an <img> from here instead.
 */
export function Mark({ className = "size-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <rect width="40" height="40" rx="9" className="fill-navy-800" />
      <path d="M20 7c3.6 4 5.4 6.9 5.4 9.6a5.4 5.4 0 0 1-10.8 0C14.6 13.9 16.4 11 20 7z" className="fill-gold-300" />
      <path d="M7 24.5c5 0 9.6.8 13 3.3 3.4-2.5 8-3.3 13-3.3-1 5.6-5.8 9-13 9s-12-3.4-13-9z" fill="#fff" />
    </svg>
  );
}

export function SiteHeader({ active }: { active?: "submit" | "track" }) {
  const link = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className="rounded-md px-3 py-2 text-base font-medium text-navy-100 transition-colors hover:bg-navy-800 hover:text-white aria-[current=page]:bg-navy-800 aria-[current=page]:text-white"
    >
      {label}
    </Link>
  );
  return (
    <header className="border-b-3 border-gold-500 bg-navy-950 text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3 rounded-md">
          <Mark className="size-11 shrink-0" />
          <span className="min-w-0 leading-tight">
            <span className="block max-w-[17rem] text-[0.9375rem] font-semibold text-balance sm:max-w-none sm:text-lg">{SCHOOL.name}</span>
            <span className="block text-sm text-navy-200">{SCHOOL.city}</span>
          </span>
        </Link>
        <nav className="-mx-1 flex gap-1" aria-label="Main">
          {link("/", "Submit work", active === "submit")}
          {link("/track", "Track submission", active === "track")}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-8 text-base text-quiet sm:px-6">
      <p>{SCHOOL.name}, {SCHOOL.city}</p>
      <Link href="/admin" className="underline-offset-4 hover:text-navy-900 hover:underline">Staff sign-in</Link>
    </footer>
  );
}
