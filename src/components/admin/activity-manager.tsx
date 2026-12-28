"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteActivity, moveActivity, saveActivity, setActivityActive } from "@/app/admin/actions";
import { ActivityIcon } from "@/components/activity-icon";
import { ErrorNote, Field, Spinner } from "@/components/ui";
import { plural } from "@/lib/format";
import type { ActivityRow } from "@/lib/types";
import { Modal } from "./modal";
import { useAction } from "./use-action";

const iconButton = "grid size-10 place-items-center rounded-lg text-quiet transition-colors hover:bg-navy-100 hover:text-navy-900 disabled:opacity-30";

export function AddActivity() {
  return <NameDialog trigger={(open) => <button type="button" onClick={open} className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden />Add activity</button>} />;
}

function NameDialog({ activity, trigger }: { activity?: ActivityRow; trigger: (open: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pending, error, setError, run } = useAction();
  const close = () => { setOpen(false); setError(null); };
  return (
    <>
      {trigger(() => setOpen(true))}
      <Modal open={open} onClose={close} title={activity ? "Rename activity" : "Add activity"}>
        <form onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          run(() => saveActivity(activity?.id ?? null, form), close);
        }}>
          <Field id="a-name" label="Activity name" hint={activity?.submission_count ? "The new name also shows on work already submitted." : "Parents see this name when they submit work."}>
            <input id="a-name" name="name" required maxLength={60} defaultValue={activity?.name} className="field" autoFocus autoComplete="off" />
          </Field>
          {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
          <div className="mt-5 flex justify-end"><button className="btn btn-primary btn-sm" disabled={pending}>{pending && <Spinner className="size-4" />}{activity ? "Save name" : "Add activity"}</button></div>
        </form>
      </Modal>
    </>
  );
}

function DeleteDialog({ activity }: { activity: ActivityRow }) {
  const [open, setOpen] = useState(false);
  const { pending, error, setError, run } = useAction();
  const close = () => { setOpen(false); setError(null); };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${iconButton} hover:text-bad`} aria-label={`Delete ${activity.name}`}><Trash2 className="size-4.5" aria-hidden /></button>
      <Modal open={open} onClose={close} title={`Delete ${activity.name}?`}>
        {activity.submission_count > 0 ? (
          <>
            <p>{plural(activity.submission_count, "submission uses", "submissions use")} this activity, so it can’t be deleted. Disable it to stop new work while keeping what’s been sent.</p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" className="btn btn-secondary btn-sm" onClick={close}>Close</button>
              {activity.is_active && <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => run(() => setActivityActive(activity.id, false), close)}>Disable activity</button>}
            </div>
          </>
        ) : (
          <>
            <p>No work has been submitted for it, so nothing else is affected.</p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" className="btn btn-secondary btn-sm" onClick={close}>Keep it</button>
              <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => run(() => deleteActivity(activity.id), close)}>{pending && <Spinner className="size-4" />}Delete activity</button>
            </div>
          </>
        )}
        {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
      </Modal>
    </>
  );
}

export function ActivityManager({ activities }: { activities: ActivityRow[] }) {
  const { pending, error, run } = useAction();
  return (
    <>
      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}
      <ul className="panel divide-y divide-line overflow-hidden" aria-busy={pending}>
        {activities.map((a, i) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:flex-nowrap sm:px-5">
            <ActivityIcon name={a.name} className={`size-5 shrink-0 ${a.is_active ? "text-gold-600" : "text-navy-200"}`} />
            <div className="min-w-0 flex-1 leading-snug">
              <p className={`font-semibold break-words ${a.is_active ? "text-navy-900" : "text-quiet"}`}>{a.name}</p>
              <p className="text-base text-quiet">{plural(a.submission_count, "submission")}</p>
            </div>
            <button
              type="button" role="switch" aria-checked={a.is_active} aria-label={`${a.name} open to parents`} disabled={pending}
              onClick={() => run(() => setActivityActive(a.id, !a.is_active))}
              className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-base"
            >
              <span className="w-14 text-right text-quiet group-aria-checked:text-good">{a.is_active ? "Open" : "Disabled"}</span>
              <span className="h-6 w-11 rounded-full bg-navy-200 p-0.5 transition-colors group-aria-checked:bg-good"><span className="block size-5 rounded-full bg-white shadow-sm transition-transform group-aria-checked:translate-x-5" /></span>
            </button>
            <div className="flex max-sm:ml-auto">
              <button type="button" className={iconButton} disabled={pending || i === 0} onClick={() => run(() => moveActivity(a.id, -1))} aria-label={`Move ${a.name} up`}><ArrowUp className="size-4.5" aria-hidden /></button>
              <button type="button" className={iconButton} disabled={pending || i === activities.length - 1} onClick={() => run(() => moveActivity(a.id, 1))} aria-label={`Move ${a.name} down`}><ArrowDown className="size-4.5" aria-hidden /></button>
              <NameDialog activity={a} trigger={(open) => <button type="button" onClick={open} className={iconButton} aria-label={`Rename ${a.name}`}><Pencil className="size-4.5" aria-hidden /></button>} />
              <DeleteDialog activity={a} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
