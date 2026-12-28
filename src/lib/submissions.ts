import "server-only";
import { randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BUCKET } from "./config";
import { extensionOf } from "./file-types";
import type { FileRow } from "./types";

// No 0/O, 1/I/L or U: easy to read aloud and copy from paper
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

/** e.g. WV-7K3M-Q9TX-2BHC — 12 random characters, far too many to guess. */
export function newPublicId() {
  const chars = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `WV-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}

/** Accepts the ID however it was typed: lower case, spaces, missing dashes. */
export function normalisePublicId(input: string) {
  const chars = input.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^WV/, "");
  return /^[A-Z0-9]{12}$/.test(chars)
    ? `WV-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`
    : null;
}

/** member-id/submission-id/01-file-name.ext, using only characters storage accepts. */
export function storagePath(memberId: string, publicId: string, position: number, name: string) {
  const ext = extensionOf(name);
  const base = name
    .slice(0, name.length - ext.length - 1)
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${memberId}/${publicId}/${String(position).padStart(2, "0")}-${base || "file"}.${ext}`;
}

export type PublicSubmission = {
  publicId: string;
  studentId: string;
  studentName: string;
  memberId: string;
  className: string;
  section: string | null;
  activity: string;
  note: string | null;
  submittedAt: string;
  files: Pick<FileRow, "id" | "original_name" | "size_bytes" | "kind">[];
};

/** A completed submission by its public ID. Drafts are treated as not found. */
export async function findSubmission(db: SupabaseClient, publicId: string): Promise<PublicSubmission | null> {
  const { data: row, error } = await db
    .from("submission_overview").select("*").eq("public_id", publicId).maybeSingle();
  if (error) throw error;
  if (!row) return null;

  const { data: files, error: filesError } = await db
    .from("submission_files").select("id, original_name, size_bytes, kind")
    .eq("submission_id", row.id).order("position");
  if (filesError) throw filesError;

  return {
    publicId: row.public_id, studentId: row.student_id, studentName: row.student_name,
    memberId: row.member_id, className: row.class_name, section: row.section,
    activity: row.activity_name, note: row.note, submittedAt: row.submitted_at,
    files: files as PublicSubmission["files"],
  };
}

/** Deletes stored files first, so a failure never leaves files nobody can see. */
export async function removeStoredFiles(db: SupabaseClient, paths: string[]) {
  if (!paths.length) return;
  const { error } = await db.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}
