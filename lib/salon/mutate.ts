import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

export type SalonResult = { ok: true } | { ok: false; error: string };

type Client = Awaited<ReturnType<typeof createClient>>;

export const notFound = { error: { message: "No se encontró el registro. Actualiza la página." } };

export async function mutate<S extends z.ZodTypeAny>(schema: S, input: unknown, run: (supabase: Client, data: z.output<S>) => Promise<{ error: { message: string } | null } | void>): Promise<SalonResult> {
  await requireAdmin();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const result = await run(await createClient(), parsed.data);
    if (result?.error) return { ok: false, error: result.error.message };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo guardar" };
  }
  revalidatePath("/admin/salon", "layout");
  return { ok: true };
}
