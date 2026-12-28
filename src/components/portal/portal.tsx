"use client";

import { useState } from "react";
import { StudentForm } from "./student-form";
import { SubmitForm } from "./submit-form";
import { ErrorNote } from "@/components/ui";
import { classLabel } from "@/lib/format";
import type { ParentStudent } from "@/lib/types";
import { api } from "@/lib/upload";

export function Portal({
  initialStudent, activities,
}: { initialStudent: ParentStudent | null; activities: { id: string; name: string }[] }) {
  const [student, setStudent] = useState(initialStudent);
  const [ended, setEnded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function changeStudent() {
    try {
      await api("/api/student", "DELETE");
      setProblem(null);
      setStudent(null);
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  if (!student) {
    return (
      <div className="space-y-4">
        {ended && <ErrorNote>Your session ended, so nothing was submitted. Enter the student’s details again to continue.</ErrorNote>}
        <StudentForm onVerified={(s) => { setEnded(false); setStudent(s); }} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section aria-label="Student" className="panel flex items-center gap-4 border-l-4 border-l-gold-500 px-5 py-4 sm:px-8">
        <div className="min-w-0 flex-1 leading-snug">
          <p className="text-xl font-semibold break-words text-navy-900">{student.name}</p>
          <p className="text-quiet">{classLabel(student.className, student.section)}, Member ID {student.memberId}</p>
        </div>
        <button type="button" onClick={changeStudent} className="btn btn-ghost btn-sm shrink-0">Change<span className="sr-only"> student</span></button>
      </section>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      <SubmitForm key={student.id} student={student} activities={activities} onSessionEnded={() => { setEnded(true); setStudent(null); }} />
    </div>
  );
}
