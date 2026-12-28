/** Submission IDs sent from this device, so parents can find them again. */
export type Recent = { publicId: string; activity: string; student: string; at: string };

const KEY = "wv_recent";

export function readRecent(): Recent[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function addRecent(entry: Recent) {
  try {
    localStorage.setItem(KEY, JSON.stringify([entry, ...readRecent()].slice(0, 30)));
  } catch {
    // Private browsing: the list is a convenience, so carry on without it
  }
}
