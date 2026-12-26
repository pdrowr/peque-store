"use server";

import { after } from "next/server";
import { BookingError, book, findOpenDays, requestSchema, slotsSchema, type BookingInput, type BookingResult, type SlotsInput, type SlotsResult } from "@/lib/agenda/booking";
import { requestNotice } from "@/lib/push/message";
import { notifyAdmins } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase, supabaseServiceKey } from "@/lib/supabase/env";

const UNAVAILABLE = { ok: false, error: "No pudimos abrir la agenda. Inténtalo de nuevo en un momento." } as const;

async function guarded<T>(name: string, run: () => Promise<T>): Promise<T | { ok: false; error: string }> {
  if (!hasSupabase() || !supabaseServiceKey) return UNAVAILABLE;
  try {
    return await run();
  } catch (e) {
    if (e instanceof BookingError) return { ok: false, error: e.message };
    console.error(`${name} failed:`, e instanceof Error ? e.message : e);
    return UNAVAILABLE;
  }
}

export async function findSlots(input: SlotsInput): Promise<SlotsResult> {
  const parsed = slotsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  return guarded("findSlots", () => findOpenDays(createAdminClient(), parsed.data, { bySalon: false }));
}

export async function requestAppointment(input: BookingInput): Promise<BookingResult> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  return guarded("requestAppointment", async () => {
    const supabase = createAdminClient();
    const result = await book(supabase, parsed.data, { bySalon: false });
    if (result.ok) {
      const { name, day, starts } = parsed.data;
      after(() => notifyAdmins(supabase, requestNotice({ id: result.id, name, day, starts, workerNames: result.workerNames })));
    }
    return result;
  });
}
