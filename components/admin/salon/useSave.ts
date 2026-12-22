"use client";

import { useState, useTransition } from "react";
import type { SalonResult } from "@/app/admin/(panel)/salon/actions";

export function useSave() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (run: () => Promise<SalonResult>, onDone?: () => void) =>
    start(async () => {
      setError(null);
      try {
        const result = await run();
        if (result.ok) onDone?.();
        else setError(result.error);
      } catch {
        setError("No se pudo guardar. Revisa la conexión e inténtalo de nuevo.");
      }
    });
  return { error, setError, pending, save };
}
