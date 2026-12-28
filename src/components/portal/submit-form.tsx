"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, RotateCw, Send, X } from "lucide-react";
import { ActivityIcon } from "@/components/activity-icon";
import { ErrorNote, KindIcon, Spinner } from "@/components/ui";
import { MAX_FILES, MAX_NOTE } from "@/lib/config";
import { checkFile, formatBytes, matchesSignature, typeOf } from "@/lib/file-types";
import { plural } from "@/lib/format";
import { addRecent } from "@/lib/recent";
import type { ParentStudent } from "@/lib/types";
import { api, ApiError, uploadFile } from "@/lib/upload";
import { Dropzone } from "./dropzone";

type Item = {
  key: string;
  file: File;
  preview?: string;
  state: "ready" | "uploading" | "done" | "failed";
  sent: number;
  fileId?: string;
};
type Phase = "editing" | "sending" | "checking" | "stopped" | "leaving";

const SIDE_BY_SIDE = 2;

// crypto.randomUUID() is missing on plain http addresses, such as testing over home Wi-Fi
let keys = 0;
const nextKey = () => `file-${++keys}`;

async function readable(file: File) {
  try {
    return matchesSignature(file.name, new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
  } catch {
    return false;
  }
}

export function SubmitForm({
  student, activities, onSessionEnded,
}: { student: ParentStudent; activities: { id: string; name: string }[]; onSessionEnded: () => void }) {
  const router = useRouter();
  const [activityId, setActivityId] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("editing");
  const [error, setError] = useState<string | null>(null);
  const draftId = useRef<string | null>(null);
  const status = useRef<HTMLDivElement>(null);

  const busy = phase === "sending" || phase === "checking" || phase === "leaving";
  const locked = phase !== "editing";
  const total = items.reduce((n, i) => n + i.file.size, 0);
  const sent = items.reduce((n, i) => n + Math.min(i.sent, i.file.size), 0);
  const percent = total ? Math.floor((sent / total) * 100) : 0;

  const patch = (key: string, change: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));

  // Warn before closing the page mid-upload, and stop the phone going to sleep
  useEffect(() => {
    if (phase !== "sending" && phase !== "checking") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    let lock: WakeLockSentinel | undefined;
    const keepAwake = () => {
      if (document.visibilityState === "visible") {
        navigator.wakeLock?.request("screen").then((l) => { lock = l; }, () => {});
      }
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", keepAwake);
      lock?.release().catch(() => {});
    };
  }, [phase]);

  async function addFiles(files: File[]) {
    if (!files.length) return;
    const problems: string[] = [];
    const accepted: Item[] = [];
    const seen = new Set(items.map((i) => `${i.file.name}:${i.file.size}`));

    for (const file of files) {
      const id = `${file.name}:${file.size}`;
      if (seen.has(id)) continue;
      const problem = checkFile(file.name, file.size)
        ?? ((await readable(file)) ? null : "This file is damaged or isn’t the type its name says.");
      if (problem) {
        problems.push(`${file.name}: ${problem}`);
      } else if (items.length + accepted.length >= MAX_FILES) {
        problems.push(`${file.name}: only ${MAX_FILES} files fit in one submission. Send the rest separately.`);
      } else {
        seen.add(id);
        accepted.push({
          key: nextKey(), file, state: "ready", sent: 0,
          preview: typeOf(file.name)?.kind === "image" ? URL.createObjectURL(file) : undefined,
        });
      }
    }
    setItems((list) => [...list, ...accepted]);
    setRejected(problems);
    setError(null);
  }

  function removeItem(item: Item) {
    if (item.preview) URL.revokeObjectURL(item.preview);
    setItems((list) => list.filter((i) => i.key !== item.key));
  }

  /** Runs the whole submission, or picks up where a stopped one left off. */
  async function send() {
    if (!activityId) return setError("Choose the activity this work belongs to.");
    if (!items.length) return setError("Add at least one photo, video or document.");
    setError(null);
    setPhase("sending");
    requestAnimationFrame(() => status.current?.scrollIntoView({ block: "center", behavior: "smooth" }));

    try {
      let queue = items;
      if (!draftId.current) {
        const draft = await api<{ id: string; fileIds: string[] }>("/api/submissions", "POST", {
          activityId, note, files: items.map((i) => ({ name: i.file.name, size: i.file.size })),
        });
        draftId.current = draft.id;
        queue = items.map((i, n) => ({ ...i, fileId: draft.fileIds[n], state: "ready", sent: 0 }));
        setItems(queue);
      }

      const waiting = queue.filter((i) => i.state !== "done");
      let firstError: unknown;
      const worker = async () => {
        for (let item = waiting.shift(); item; item = waiting.shift()) {
          const { key, file, fileId } = item;
          patch(key, { state: "uploading" });
          try {
            await uploadFile(draftId.current!, fileId!, file, (n) => patch(key, { sent: n }));
            patch(key, { state: "done", sent: file.size });
          } catch (e) {
            firstError ??= e;
            patch(key, { state: "failed", sent: 0 });
          }
        }
      };
      await Promise.all(Array.from({ length: SIDE_BY_SIDE }, worker));
      if (firstError) throw firstError;

      setPhase("checking");
      const { publicId } = await api<{ publicId: string }>(`/api/submissions/${draftId.current}/finalize`, "POST");

      addRecent({
        publicId, student: student.name, at: new Date().toISOString(),
        activity: activities.find((a) => a.id === activityId)?.name ?? "",
      });
      setPhase("leaving");
      router.push(`/submit/success?id=${publicId}`);
    } catch (e) {
      const problem = e instanceof ApiError ? e : null;
      if (problem?.status === 401) return onSessionEnded();

      if (Array.isArray(problem?.body.missing)) {
        const missing = problem.body.missing as string[];
        setItems((list) => list.map((i) => (missing.includes(i.fileId ?? "") ? { ...i, state: "failed", sent: 0 } : i)));
      }
      if (Array.isArray(problem?.body.invalid)) {
        draftId.current = null; // the server has discarded this attempt
        setItems((list) => list.map((i) => ({ ...i, state: "ready", sent: 0, fileId: undefined })));
      }
      setError(problem?.message ?? "Some files didn’t finish uploading. Check your internet connection, then try again.");
      setPhase(draftId.current ? "stopped" : "editing");
    }
  }

  /** Throws away the unfinished attempt and unlocks the form. */
  function edit() {
    if (draftId.current) api(`/api/submissions/${draftId.current}`, "DELETE").catch(() => {}); // the daily clean-up is the fallback
    draftId.current = null;
    setItems((list) => list.map((i) => ({ ...i, state: "ready", sent: 0, fileId: undefined })));
    setError(null);
    setPhase("editing");
  }

  if (!activities.length) {
    return (
      <div className="panel p-8 text-center">
        <h2 className="text-2xl">No activities are open yet</h2>
        <p className="mt-2 text-quiet">The school hasn’t opened any activities for submission. Please check again later.</p>
      </div>
    );
  }

  return (
    <div className="panel divide-y divide-line">
      <fieldset disabled={locked} className="p-5 sm:p-8">
        <legend className="float-left mb-4 w-full text-2xl font-semibold text-navy-900 [font-stretch:112%]">Which activity is this for?</legend>
        <div className="clear-both grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {activities.map((a) => (
            <label
              key={a.id}
              className="relative flex min-h-14 items-center gap-2.5 rounded-lg border border-navy-200 px-3 py-2 leading-tight font-medium transition-colors hover:border-navy-500 has-checked:border-navy-900 has-checked:bg-navy-900 has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-500 has-disabled:cursor-not-allowed has-disabled:not-has-checked:opacity-50"
            >
              <input type="radio" name="activity" value={a.id} checked={activityId === a.id} className="peer sr-only"
                onChange={() => { setActivityId(a.id); setError(null); }} />
              <ActivityIcon name={a.name} className="size-5 shrink-0 text-gold-600 peer-checked:text-gold-300" />
              <span className="min-w-0 break-words">{a.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className="p-5 sm:p-8">
        <h2 className="text-2xl">Add the work</h2>
        <div className="mt-4 space-y-4">
          {!locked && <Dropzone onFiles={addFiles} />}

          {rejected.length > 0 && !locked && (
            <ErrorNote>
              <p className="font-semibold">{plural(rejected.length, "file was", "files were")} not added</p>
              <ul className="mt-1 space-y-1 break-words">{rejected.map((r) => <li key={r}>{r}</li>)}</ul>
            </ErrorNote>
          )}

          {items.length > 0 && (
            <ul className="space-y-2" aria-label="Files to send">
              {items.map((item) => <FileCard key={item.key} item={item} locked={locked} onRemove={() => removeItem(item)} />)}
            </ul>
          )}
        </div>

        <label htmlFor="note" className="mt-6 mb-1.5 block font-medium text-navy-900">Note for the teacher (optional)</label>
        <textarea id="note" rows={3} maxLength={MAX_NOTE} disabled={locked} value={note} onChange={(e) => setNote(e.target.value)}
          className="field disabled:bg-navy-50" placeholder="For example, what the project is about or which pages these are" />
        {note.length > MAX_NOTE - 200 && <p className="mt-1 text-base text-quiet">{MAX_NOTE - note.length} characters left</p>}
      </section>

      <div ref={status} className="space-y-4 p-5 sm:p-8">
        {(busy || phase === "stopped") && (
          <div>
            <div className="mb-2 flex justify-between gap-4 font-medium">
              <span aria-live="polite">
                {phase === "sending" && "Uploading. Keep this page open."}
                {phase === "checking" && "Checking every file arrived safely"}
                {phase === "leaving" && "Submitted. Opening your slip"}
                {phase === "stopped" && "Not submitted yet"}
              </span>
              <span className="tabular-nums">{percent}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-navy-100" role="progressbar" aria-label="Upload progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full bg-gold-500 transition-[width] duration-300 ${busy ? "animate-pulse-bar" : ""}`} style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-2 text-base tabular-nums text-quiet">{formatBytes(sent)} of {formatBytes(total)}</p>
          </div>
        )}

        {error && <ErrorNote>{error}</ErrorNote>}

        {phase === "stopped" ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn btn-primary" onClick={send}><RotateCw className="size-5" aria-hidden />Try again</button>
            <button type="button" className="btn btn-secondary" onClick={edit}>Change files</button>
          </div>
        ) : (
          <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={send} disabled={busy}>
            {busy ? <Spinner /> : <Send className="size-5" aria-hidden />}
            {busy ? "Submitting" : items.length ? `Submit ${plural(items.length, "file")}` : "Submit work"}
          </button>
        )}
      </div>
    </div>
  );
}

function FileCard({ item, locked, onRemove }: { item: Item; locked: boolean; onRemove: () => void }) {
  const { file, state, sent, preview } = item;
  const percent = Math.min(100, Math.floor((sent / file.size) * 100));

  return (
    <li className="relative overflow-hidden rounded-xl border border-line bg-white" data-state={state}>
      <div className="flex items-center gap-3 p-2.5">
        {preview
          // A local preview of the parent's own photo; next/image has nothing to optimise here
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={preview} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
          : <KindIcon kind={typeOf(file.name)!.kind} />}
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-medium" title={file.name}>{file.name}</p>
          <p className="text-base tabular-nums text-quiet">
            {state === "uploading" ? `${formatBytes(sent)} of ${formatBytes(file.size)}` : formatBytes(file.size)}
            {state === "failed" && <span className="text-bad">, didn’t finish</span>}
            {state === "ready" && locked && ", waiting"}
          </p>
        </div>
        {!locked && (
          <button type="button" onClick={onRemove} aria-label={`Remove ${file.name}`} className="grid size-11 shrink-0 place-items-center rounded-lg text-quiet transition-colors hover:bg-bad-soft hover:text-bad">
            <X className="size-5" aria-hidden />
          </button>
        )}
        {state === "uploading" && <span className="pr-2 font-medium tabular-nums">{percent}%</span>}
        {state === "done" && <CircleCheck className="mr-2 size-6 text-good" aria-label="Uploaded" />}
      </div>
      {state === "uploading" && (
        <div className="absolute inset-x-0 bottom-0 h-1 bg-navy-100"><div className="h-full bg-gold-500 transition-[width] duration-300" style={{ width: `${percent}%` }} /></div>
      )}
    </li>
  );
}
