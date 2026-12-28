"use client";

import { useState } from "react";
import { ErrorNote, Field, Spinner } from "@/components/ui";
import { CLASSES } from "@/lib/config";
import type { ParentStudent } from "@/lib/types";
import { api, ApiError } from "@/lib/upload";

export function StudentForm({ onVerified }: { onVerified: (student: ParentStudent) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const { student } = await api<{ student: ParentStudent }>("/api/student", "POST", values);
      onVerified(student);
    } catch (e) {
      const problem = e as ApiError;
      setError(problem.message);
      setFields((problem.body?.fields as Record<string, string>) ?? {});
      setBusy(false);
    }
  }

  const invalid = (name: string) => ({ "aria-invalid": fields[name] ? true : undefined, "aria-describedby": `${name}-note` });

  return (
    <form onSubmit={submit} className="panel p-5 sm:p-8" noValidate>
      <h2 className="text-2xl">Who is this work from?</h2>
      <p className="mt-1 text-quiet">Enter these once. You can then send as many activities as you like.</p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field id="memberId" label="Student Member ID" hint="As printed on the school ID card" error={fields.memberId}>
          <input id="memberId" name="memberId" className="field uppercase" required autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} {...invalid("memberId")} />
        </Field>
        <Field id="name" label="Student’s full name" hint="As in school records" error={fields.name}>
          <input id="name" name="name" className="field" required autoComplete="off" autoCapitalize="words" maxLength={120} {...invalid("name")} />
        </Field>
        <Field id="className" label="Class" error={fields.className}>
          <select id="className" name="className" className="field" required defaultValue="" {...invalid("className")}>
            <option value="" disabled>Choose a class</option>
            {CLASSES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field id="section" label="Section (if any)" error={fields.section}>
          <input id="section" name="section" className="field uppercase" autoComplete="off" maxLength={10} {...invalid("section")} />
        </Field>
      </div>

      {error && <div className="mt-5"><ErrorNote>{error}</ErrorNote></div>}

      <button className="btn btn-primary mt-6 w-full sm:w-auto" disabled={busy}>
        {busy && <Spinner />}{busy ? "Checking details" : "Continue"}
      </button>
    </form>
  );
}
