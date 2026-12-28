"use client";

import { useActionState } from "react";
import { ErrorNote, Field, Spinner } from "@/components/ui";
import { signIn } from "@/app/admin/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="space-y-5">
      <Field id="email" label="Email"><input id="email" name="email" type="email" required autoComplete="username" className="field" /></Field>
      <Field id="password" label="Password"><input id="password" name="password" type="password" required autoComplete="current-password" className="field" /></Field>
      {state && !state.ok && <ErrorNote>{state.error}</ErrorNote>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending && <Spinner />}{pending ? "Signing in" : "Sign in"}</button>
    </form>
  );
}
