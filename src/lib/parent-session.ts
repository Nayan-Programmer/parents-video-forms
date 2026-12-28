import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "./env";
import type { ParentStudent } from "./types";

/**
 * After a student's details are checked once, they are kept in a signed,
 * HTTP-only cookie so parents can send several activities without retyping.
 * The browser cannot read or change it.
 */
const COOKIE = "wv_student";
const HOURS = 12;

const sign = (payload: string) =>
  createHmac("sha256", env.sessionSecret).update(payload).digest("base64url");

export async function setParentSession(student: ParentStudent) {
  const payload = Buffer.from(
    JSON.stringify({ student, exp: Date.now() + HOURS * 3600_000 }),
  ).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: HOURS * 3600,
  });
}

export async function getParentStudent(): Promise<ParentStudent | null> {
  const [payload, signature] = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
  if (!payload || !signature) return null;

  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(payload));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  try {
    const { student, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return exp > Date.now() ? student : null;
  } catch {
    return null;
  }
}

export async function clearParentSession() {
  (await cookies()).delete(COOKIE);
}
