"use client";

import { useState } from "react";
import { Download, ExternalLink, Maximize2 } from "lucide-react";
import { KindIcon } from "@/components/ui";
import { formatBytes } from "@/lib/file-types";
import type { FileKind } from "@/lib/config";
import { Modal } from "./modal";

export type GalleryFile = { id: string; name: string; kind: FileKind; size: number; url: string; downloadUrl: string };

export function FileGallery({ files }: { files: GalleryFile[] }) {
  const [open, setOpen] = useState<GalleryFile | null>(null);
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {files.map((f) => (
          <li key={f.id} className="panel flex flex-col overflow-hidden">
            <Preview file={f} onOpen={() => setOpen(f)} />
            <div className="flex flex-1 items-center gap-3 border-t border-line p-3">
              <div className="min-w-0 flex-1 leading-snug">
                <p className="truncate font-medium" title={f.name}>{f.name}</p>
                <p className="text-base text-quiet">{formatBytes(f.size)}</p>
              </div>
              <a href={f.downloadUrl} className="btn btn-secondary btn-sm px-3" aria-label={`Download ${f.name}`}><Download className="size-4" aria-hidden />Download</a>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.name ?? ""} wide>
        {open?.kind === "image" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={open.url} alt={open.name} className="mx-auto max-h-[75dvh] rounded-lg object-contain" />
        )}
        {open?.kind === "pdf" && <iframe src={open.url} title={open.name} className="h-[75dvh] w-full rounded-lg border border-line" />}
        {open && (
          <div className="mt-3 flex flex-wrap gap-2.5">
            <a href={open.downloadUrl} className="btn btn-primary btn-sm"><Download className="size-4" aria-hidden />Download</a>
            <a href={open.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><ExternalLink className="size-4" aria-hidden />Open in a new tab</a>
          </div>
        )}
      </Modal>
    </>
  );
}

function Preview({ file, onOpen }: { file: GalleryFile; onOpen: () => void }) {
  const [broken, setBroken] = useState(false);
  const frame = "relative grid aspect-[4/3] w-full place-items-center overflow-hidden bg-navy-50";

  if (broken) {
    return <div className={frame}><p className="px-6 text-center text-base text-quiet">This browser can’t show this {file.kind === "video" ? "video format" : "file"}. Download it to open it.</p></div>;
  }
  if (file.kind === "video") {
    return <div className={`${frame} bg-navy-950`}><video src={file.url} controls preload="metadata" playsInline onError={() => setBroken(true)} className="size-full object-contain" /></div>;
  }
  if (file.kind === "image" || file.kind === "pdf") {
    return (
      <button type="button" onClick={onOpen} className={`${frame} group`} aria-label={`Preview ${file.name}`}>
        {file.kind === "image"
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={file.url} alt="" loading="lazy" onError={() => setBroken(true)} className="size-full object-contain" />
          : <span className="flex flex-col items-center gap-2 font-medium text-navy-700"><KindIcon kind="pdf" />Preview PDF</span>}
        <span className="absolute top-2.5 right-2.5 grid size-9 place-items-center rounded-lg bg-navy-950/70 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><Maximize2 className="size-4" aria-hidden /></span>
      </button>
    );
  }
  return <div className={frame}><span className="flex flex-col items-center gap-2 text-base text-quiet"><KindIcon kind={file.kind} />Download to open</span></div>;
}
