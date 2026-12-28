/** School details and choices that are safe to use in the browser. */
export const SCHOOL = {
  name: "Shree Swaminarayan Gurukul International School",
  city: "Gurugram",
  portal: "Winter Vacation Homework",
};

/** Class list, in teaching order. Add or remove classes here. */
export const CLASSES = [
  "Nursery", "LKG", "UKG",
  "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7",
] as const;

export const BUCKET = "winter-submissions";
export const MAX_FILES = 15;
export const MAX_NOTE = 1000;
export const PAGE_SIZE = 20;

const MB = 1024 * 1024;
const videoMb = Number(process.env.NEXT_PUBLIC_MAX_VIDEO_MB);

export type FileKind = "image" | "video" | "pdf" | "document";

export const SIZE_LIMIT: Record<FileKind, number> = {
  image: 20 * MB,
  pdf: 50 * MB,
  document: 25 * MB,
  video: (Number.isFinite(videoMb) && videoMb > 0 ? videoMb : 50) * MB,
};
