"use client";

import { useRef, useState } from "react";
import { FileText, Film, ImageIcon } from "lucide-react";
import { MAX_FILES, SIZE_LIMIT } from "@/lib/config";
import { ACCEPT, formatBytes } from "@/lib/file-types";

export function Dropzone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [over, setOver] = useState(false);

  const enter = (delta: number) => {
    depth.current += delta;
    setOver(depth.current > 0);
  };

  return (
    <div
      onDragEnter={(e) => { e.preventDefault(); enter(1); }}
      onDragLeave={() => enter(-1)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        depth.current = 0;
        setOver(false);
        onFiles([...e.dataTransfer.files]);
      }}
      data-over={over}
      className="group rounded-xl border-2 border-dashed border-navy-200 bg-navy-50 px-5 py-7 text-center transition-colors hover:border-navy-500 data-[over=true]:border-gold-500 data-[over=true]:bg-gold-100"
    >
      <div className="mx-auto flex h-16 w-32 items-end justify-center" aria-hidden>
        {[
          { Icon: ImageIcon, pose: "-rotate-12 translate-x-3 group-hover:-translate-x-1 group-data-[over=true]:-translate-x-2" },
          { Icon: FileText, pose: "z-10 -translate-y-2 group-data-[over=true]:animate-lift" },
          { Icon: Film, pose: "rotate-12 -translate-x-3 group-hover:translate-x-1 group-data-[over=true]:translate-x-2" },
        ].map(({ Icon, pose }, i) => (
          <span key={i} className={`grid h-14 w-11 place-items-center rounded-md border border-navy-200 bg-white text-navy-700 shadow-sm transition-transform duration-300 ${pose}`}>
            <Icon className="size-5" />
          </span>
        ))}
      </div>

      <p className="mt-4 text-lg font-semibold text-navy-900">
        {over ? "Drop to add" : <><span className="hidden sm:inline">Drag files here, or choose them</span><span className="sm:hidden">Photos, videos or documents</span></>}
      </p>
      <button type="button" className="btn btn-secondary mt-3" onClick={() => input.current?.click()}>Choose files</button>
      <p className="mx-auto mt-3 max-w-md text-base text-quiet">
        Up to {MAX_FILES} files. Photos up to {formatBytes(SIZE_LIMIT.image)}, PDFs {formatBytes(SIZE_LIMIT.pdf)}, documents {formatBytes(SIZE_LIMIT.document)}, videos {formatBytes(SIZE_LIMIT.video)}.
      </p>
      <input
        ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Choose files"
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
