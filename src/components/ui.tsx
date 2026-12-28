import { AlertCircle, FileText, FileType2, Film, ImageIcon, LoaderCircle } from "lucide-react";
import type { FileKind } from "@/lib/config";

export function Field({
  id, label, hint, error, children,
}: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium text-navy-900">{label}</label>
      {children}
      {error
        ? <p id={`${id}-note`} className="mt-1.5 text-base text-bad">{error}</p>
        : hint && <p id={`${id}-note`} className="mt-1.5 text-base text-quiet">{hint}</p>}
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex gap-2.5 rounded-lg bg-bad-soft px-4 py-3 text-bad">
      <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export const Spinner = ({ className = "size-5" }: { className?: string }) => (
  <LoaderCircle className={`animate-spin ${className}`} aria-hidden />
);

const KIND = {
  image: { Icon: ImageIcon, tone: "bg-good-soft text-good" },
  video: { Icon: Film, tone: "bg-navy-100 text-navy-700" },
  pdf: { Icon: FileText, tone: "bg-bad-soft text-bad" },
  document: { Icon: FileType2, tone: "bg-gold-100 text-gold-600" },
} satisfies Record<FileKind, unknown>;

export function KindIcon({ kind }: { kind: FileKind }) {
  const { Icon, tone } = KIND[kind];
  return (
    <span className={`grid size-11 shrink-0 place-items-center rounded-lg ${tone}`}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}
