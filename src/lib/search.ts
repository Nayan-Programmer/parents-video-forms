import "server-only";
import { PAGE_SIZE } from "./config";

export type RawParams = Record<string, string | string[] | undefined>;

export const param = (params: RawParams, key: string) => {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value ?? "").trim().slice(0, 100);
};

/** Builds an "any of these columns contains" filter with everything typed treated as plain text. */
export function containsAny(columns: string[], text: string) {
  const like = text.replace(/[\\%_]/g, "\\$&");
  const quoted = `"%${like.replace(/["\\]/g, "\\$&")}%"`;
  return columns.map((c) => `${c}.ilike.${quoted}`).join(",");
}

export function pageRange(params: RawParams) {
  const page = Math.min(10_000, Math.max(1, Math.floor(Number(param(params, "page"))) || 1));
  return { page, from: (page - 1) * PAGE_SIZE, to: page * PAGE_SIZE - 1 };
}

/** School days start and end at midnight in India, whatever the server's clock says. */
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
export const dayStart = (v: string) => `${v}T00:00:00+05:30`;
export const nextDayStart = (v: string) => new Date(Date.parse(dayStart(v)) + 86_400_000).toISOString();
