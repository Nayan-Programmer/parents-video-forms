export function PageHead({ title, note, children }: { title: string; note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0"><h1 className="text-3xl break-words">{title}</h1>{note && <p className="mt-1 text-quiet">{note}</p>}</div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="panel px-6 py-14 text-center">
      <p className="text-lg font-semibold text-navy-900">{title}</p>
      <div className="mx-auto mt-1 max-w-md text-quiet">{children}</div>
    </div>
  );
}
