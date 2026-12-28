import Link from "next/link";
import { SiteHeader } from "@/components/brand";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-3xl">Page not found</h1>
        <p className="mt-3 text-quiet">The link may be old or mistyped.</p>
        <Link href="/" className="btn btn-primary mt-6">Go to the submission page</Link>
      </main>
    </>
  );
}
