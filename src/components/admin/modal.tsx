"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function Modal({
  open, onClose, title, wide = false, children,
}: { open: boolean; onClose: () => void; title: string; wide?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref} onClose={onClose} aria-label={title}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={`m-auto w-[calc(100%-2rem)] rounded-2xl bg-white p-0 text-ink backdrop:bg-navy-950/60 ${wide ? "max-w-5xl" : "max-w-lg"}`}
    >
      {open && (
        <div className={wide ? "p-3 sm:p-4" : "p-5 sm:p-6"}>
          <div className="mb-3 flex items-start justify-between gap-4">
            <h2 className={`min-w-0 break-words ${wide ? "px-1 pt-1.5 text-lg" : "pt-1 text-xl"}`}>{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg text-quiet hover:bg-navy-50 hover:text-ink"><X className="size-5" aria-hidden /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
