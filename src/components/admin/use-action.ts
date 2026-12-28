"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/types";

/** Runs a server action and keeps its pending state and error message. */
export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<ActionResult>, onDone?: (message?: string) => void) {
    setError(null);
    start(async () => {
      const result = await action();
      if (!result) return; // the action redirected
      if (result.ok) onDone?.(result.message);
      else setError(result.error);
    });
  }
  return { pending, error, setError, run };
}
