"use client";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel p-10 text-center">
      <h1 className="text-2xl">These records didn’t load</h1>
      <p className="mt-2 text-quiet">The database couldn’t be reached. Nothing has been changed.</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-5">Try again</button>
    </div>
  );
}
