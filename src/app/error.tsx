"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-3xl">This page didn’t load</h1>
      <p className="mt-3 text-quiet">The school’s records couldn’t be reached. Check your internet connection and try again.</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-6">Try again</button>
    </main>
  );
}
