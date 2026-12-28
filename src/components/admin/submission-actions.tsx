"use client";

import { useState } from "react";
import { FolderDown, Trash2 } from "lucide-react";
import { deleteSubmission } from "@/app/admin/actions";
import { ErrorNote, Spinner } from "@/components/ui";
import { formatBytes } from "@/lib/file-types";
import { plural } from "@/lib/format";
import type { GalleryFile } from "./file-gallery";
import { Modal } from "./modal";
import { useAction } from "./use-action";

type SaveWindow = Window & {
  showSaveFilePicker?: (o: { suggestedName: string }) => Promise<{ createWritable: () => Promise<WritableStream<Uint8Array>> }>;
};

/** Two files with the same name must not overwrite each other inside the ZIP. */
function uniqueNames(files: GalleryFile[]) {
  const used = new Set<string>();
  return files.map(({ name }) => {
    const dot = name.lastIndexOf(".");
    let candidate = name;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export function DownloadAll({ files, zipName }: { files: GalleryFile[]; zipName: string }) {
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const total = files.reduce((n, f) => n + f.size, 0);

  /** Builds the ZIP in the browser, straight from storage, so big videos never pass through the website's server. */
  async function download() {
    setError(null);
    try {
      let target: WritableStream<Uint8Array> | null = null;
      const picker = (window as SaveWindow).showSaveFilePicker;
      if (picker) target = await (await picker.call(window, { suggestedName: zipName })).createWritable();

      setPercent(0);
      const { downloadZip } = await import("client-zip");
      const names = uniqueNames(files);
      let received = 0;
      async function* entries() {
        for (const [i, file] of files.entries()) {
          const response = await fetch(file.url);
          if (!response.ok || !response.body) throw new Error(file.name);
          const counted = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, controller) {
              received += chunk.length;
              setPercent(Math.floor((received / total) * 100));
              controller.enqueue(chunk);
            },
          }));
          yield { name: names[i], input: counted, size: file.size };
        }
      }
      const zip = downloadZip(entries());

      if (target) {
        await zip.body!.pipeTo(target);
      } else {
        const url = URL.createObjectURL(await zip.blob());
        Object.assign(document.createElement("a"), { href: url, download: zipName }).click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("The download stopped before it finished. Refresh this page and try again.");
    } finally {
      setPercent(null);
    }
  }

  return (
    <div>
      <button type="button" onClick={download} disabled={percent !== null} className="btn btn-primary btn-sm">
        {percent === null ? <FolderDown className="size-4" aria-hidden /> : <Spinner className="size-4" />}
        {percent === null ? `Download all (${formatBytes(total)})` : `Preparing ZIP, ${percent}%`}
      </button>
      {error && <p role="alert" className="mt-2 max-w-xs text-base text-bad">{error}</p>}
    </div>
  );
}

export function DeleteSubmission({ id, student, activity, fileCount }: { id: string; student: string; activity: string; fileCount: number }) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAction();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary btn-sm text-bad hover:border-bad"><Trash2 className="size-4" aria-hidden />Delete</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Delete this submission?">
        <p>{student}’s {activity} work and its {plural(fileCount, "file")} will be permanently deleted. This can’t be undone, and the parent’s submission ID will stop working.</p>
        {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
        <div className="mt-6 flex justify-end gap-2.5">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>Keep it</button>
          <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => run(() => deleteSubmission(id))}>
            {pending && <Spinner className="size-4" />}Delete submission
          </button>
        </div>
      </Modal>
    </>
  );
}
