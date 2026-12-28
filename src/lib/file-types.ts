import { SIZE_LIMIT, type FileKind } from "./config";

type Signature = "jpeg" | "png" | "webp" | "mp4" | "webm" | "pdf" | "ole" | "zip";
type FileType = { mime: string; kind: FileKind; signature: Signature };

/**
 * Everything parents may send. The type is decided from the file extension,
 * never from what the browser claims, and the stored bytes are checked against
 * `signature` before a submission is accepted.
 */
export const FILE_TYPES: Record<string, FileType> = {
  jpg: { mime: "image/jpeg", kind: "image", signature: "jpeg" },
  jpeg: { mime: "image/jpeg", kind: "image", signature: "jpeg" },
  png: { mime: "image/png", kind: "image", signature: "png" },
  webp: { mime: "image/webp", kind: "image", signature: "webp" },
  mp4: { mime: "video/mp4", kind: "video", signature: "mp4" },
  mov: { mime: "video/quicktime", kind: "video", signature: "mp4" },
  webm: { mime: "video/webm", kind: "video", signature: "webm" },
  pdf: { mime: "application/pdf", kind: "pdf", signature: "pdf" },
  doc: { mime: "application/msword", kind: "document", signature: "ole" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    kind: "document",
    signature: "zip",
  },
  ppt: { mime: "application/vnd.ms-powerpoint", kind: "document", signature: "ole" },
  pptx: {
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    kind: "document",
    signature: "zip",
  },
  xls: { mime: "application/vnd.ms-excel", kind: "document", signature: "ole" },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    kind: "document",
    signature: "zip",
  },
  odt: { mime: "application/vnd.oasis.opendocument.text", kind: "document", signature: "zip" },
};

export const ACCEPT = Object.entries(FILE_TYPES)
  .flatMap(([ext, t]) => [`.${ext}`, t.mime])
  .join(",");

export function extensionOf(name: string) {
  return name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
}

export const typeOf = (name: string): FileType | undefined => FILE_TYPES[extensionOf(name)];

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(bytes < 10 * 1024 ** 2 ? 1 : 0)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

/** Shared by the browser (instant feedback) and the server (the real check). */
export function checkFile(name: string, size: number): string | null {
  const type = typeOf(name);
  if (!type) return "This file type isn’t accepted. Use a photo, video, PDF, Word, PowerPoint or Excel file.";
  if (size <= 0) return "This file is empty.";
  if (size > SIZE_LIMIT[type.kind]) {
    return `Too large (${formatBytes(size)}). The limit for a ${type.kind === "image" ? "photo" : type.kind === "pdf" ? "PDF" : type.kind} is ${formatBytes(SIZE_LIMIT[type.kind])}.`;
  }
  return null;
}

/** Do the first bytes of a stored file match what its extension promises? */
export function matchesSignature(name: string, head: Uint8Array): boolean {
  const type = typeOf(name);
  if (!type) return false;
  const text = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  const bytes = (...expected: number[]) => expected.every((b, i) => head[i] === b);

  switch (type.signature) {
    case "jpeg": return bytes(0xff, 0xd8, 0xff);
    case "png": return bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "webp": return text(0, 4) === "RIFF" && text(8, 12) === "WEBP";
    // MP4 and MOV open with a box; older camera MOVs start with other box names
    case "mp4": return ["ftyp", "moov", "mdat", "wide", "free", "skip", "pnot"].includes(text(4, 8));
    case "webm": return bytes(0x1a, 0x45, 0xdf, 0xa3);
    case "pdf": return text(0, 1024).includes("%PDF-");
    case "ole": return bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
    case "zip": return bytes(0x50, 0x4b, 0x03, 0x04);
  }
}
