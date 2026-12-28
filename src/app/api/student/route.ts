import { NextResponse } from "next/server";
import { fail, isSameOrigin, withinLimit } from "@/lib/api";
import { clearParentSession, setParentSession } from "@/lib/parent-session";
import { studentSchema, verifyStudent } from "@/lib/students";
import { createServiceClient } from "@/lib/supabase/admin";

/** Checks the student's details and remembers them in a signed cookie. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail("Request blocked.", 403);

  const parsed = studentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const fields = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
    return fail("Check the highlighted details.", 422, { fields });
  }

  try {
    const db = createServiceClient();
    const allowed =
      (await withinLimit(db, "verify-ip", 60, 600)) &&
      (await withinLimit(db, "verify-id", 10, 600, parsed.data.memberId));
    if (!allowed) return fail("Too many attempts. Wait 10 minutes and try again.", 429);

    const result = await verifyStudent(db, parsed.data);
    if ("error" in result) return fail(result.error, 403);

    await setParentSession(result.student);
    return NextResponse.json({ student: result.student });
  } catch (error) {
    console.error("student check failed", error);
    return fail("We couldn’t check these details just now. Try again in a minute.", 500);
  }
}

/** Forgets the student on this device. */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return fail("Request blocked.", 403);
  await clearParentSession();
  return NextResponse.json({ ok: true });
}
