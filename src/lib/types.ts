import type { FileKind } from "./config";

export type SubmissionRow = {
  id: string;
  public_id: string;
  student_id: string;
  member_id: string;
  student_name: string;
  class_name: string;
  section: string | null;
  activity_id: string;
  activity_name: string;
  note: string | null;
  submitted_at: string;
  file_count: number;
  total_bytes: number;
};

export type StudentRow = {
  id: string;
  member_id: string;
  full_name: string;
  class_name: string;
  section: string | null;
  on_roster: boolean;
  created_at: string;
  submission_count: number;
  last_submitted_at: string | null;
};

export type ActivityRow = {
  id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
  submission_count: number;
};

export type FileRow = {
  id: string;
  original_name: string;
  storage_path: string;
  mime_type: string;
  kind: FileKind;
  size_bytes: number;
};

export type DashboardStats = {
  students: number;
  submissions: number;
  files: number;
  bytes: number;
  roster: number;
  by_activity: { id: string; name: string; count: number }[];
  by_class: { name: string; count: number; students: number }[];
};

/** What every form and button action returns. */
export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

/** The student details kept in the parent's signed cookie. */
export type ParentStudent = {
  id: string;
  memberId: string;
  name: string;
  className: string;
  section: string | null;
};
