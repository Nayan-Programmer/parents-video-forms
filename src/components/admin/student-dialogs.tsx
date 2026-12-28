"use client";

import { useState } from "react";
import { Pencil, Plus, Upload } from "lucide-react";
import { deleteStudent, importStudents, saveStudent } from "@/app/admin/actions";
import { ErrorNote, Field, Spinner } from "@/components/ui";
import { CLASSES } from "@/lib/config";
import type { StudentRow } from "@/lib/types";
import { Modal } from "./modal";
import { useAction } from "./use-action";

export function StudentDialog({ student }: { student?: StudentRow }) {
  const [open, setOpen] = useState(false);
  const { pending, error, setError, run } = useAction();
  const close = () => { setOpen(false); setError(null); };

  return (
    <>
      {student
        ? <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary btn-sm relative z-10"><Pencil className="size-4" aria-hidden />Edit<span className="sr-only"> {student.full_name}</span></button>
        : <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary btn-sm"><Plus className="size-4" aria-hidden />Add student</button>}
      <Modal open={open} onClose={close} title={student ? "Edit student" : "Add student"}>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          run(() => saveStudent(student?.id ?? null, form), close);
        }}>
          <Field id="s-member" label="Member ID" hint={student ? "Can’t be changed, because stored files are filed under it" : undefined}>
            <input id="s-member" name="memberId" required readOnly={Boolean(student)} defaultValue={student?.member_id} className="field uppercase read-only:bg-navy-50" autoComplete="off" />
          </Field>
          <Field id="s-name" label="Full name"><input id="s-name" name="name" required defaultValue={student?.full_name} className="field" autoComplete="off" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field id="s-class" label="Class">
              <select id="s-class" name="className" required defaultValue={student?.class_name ?? ""} className="field"><option value="" disabled>Choose</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field id="s-section" label="Section"><input id="s-section" name="section" defaultValue={student?.section ?? ""} maxLength={10} className="field uppercase" autoComplete="off" /></Field>
          </div>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="onRoster" defaultChecked={student?.on_roster ?? true} className="mt-1 size-5 accent-navy-900" />
            <span><span className="font-medium">On the school list</span><span className="block text-base text-quiet">Once the list has any students, only students on it can submit work.</span></span>
          </label>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="flex justify-between gap-2.5 pt-1">
            {student && student.submission_count === 0
              ? <button type="button" className="btn btn-ghost btn-sm text-bad" disabled={pending} onClick={() => { if (window.confirm(`Delete ${student.full_name}’s record?`)) run(() => deleteStudent(student.id), close); }}>Delete record</button>
              : <span />}
            <button className="btn btn-primary btn-sm" disabled={pending}>{pending && <Spinner className="size-4" />}Save student</button>
          </div>
        </form>
      </Modal>
    </>
  );
}

const TEMPLATE = "Member ID,Name,Class,Section\r\n";

export function ImportDialog({ firstImport }: { firstImport: boolean }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, setError, run } = useAction();
  const close = () => { setOpen(false); setDone(null); setError(null); };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-primary btn-sm"><Upload className="size-4" aria-hidden />Import school list</button>
      <Modal open={open} onClose={close} title="Import school list">
        {done ? (
          <>
            <p role="status" className="rounded-lg bg-good-soft px-4 py-3 font-medium text-good">{done}</p>
            <div className="mt-5 flex justify-end"><button type="button" className="btn btn-primary btn-sm" onClick={close}>Done</button></div>
          </>
        ) : (
          <form onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            run(() => importStudents(form), (message) => setDone(message ?? "Imported."));
          }}>
            <p>Choose a CSV file with the headings <strong>Member ID</strong>, <strong>Name</strong>, <strong>Class</strong> and <strong>Section</strong>. Students already in the portal are updated, and nobody is removed.</p>
            {firstImport && <p className="mt-3 rounded-lg bg-gold-100 px-4 py-3">After this first import, only students on the list can submit work.</p>}
            <input type="file" name="file" accept=".csv,text/csv" required aria-label="CSV file"
              className="mt-4 block w-full rounded-lg border border-navy-200 p-2 file:mr-3 file:rounded-md file:border-0 file:bg-navy-100 file:px-3 file:py-2 file:font-medium file:text-navy-900" />
            {error && <div className="mt-4 whitespace-pre-line"><ErrorNote>{error}</ErrorNote></div>}
            <div className="mt-5 flex flex-wrap justify-between gap-2.5">
              <a className="btn btn-ghost btn-sm" download="school-list-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`}>Get a blank template</a>
              <button className="btn btn-primary btn-sm" disabled={pending}>{pending && <Spinner className="size-4" />}{pending ? "Importing" : "Import students"}</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
