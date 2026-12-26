"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import type { SalonResult } from "@/lib/salon/mutate";
import { createClient } from "@/lib/supabase/server";
import { TEST_NOTICE } from "./message";
import { sendToDevices } from "./send";

const endpoint = z.string().url().startsWith("https://").max(1000);
const deviceSchema = z.object({ endpoint, p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) });
const failed = (error: string) => ({ ok: false, error }) as const;

export async function saveDevice(input: z.input<typeof deviceSchema>): Promise<SalonResult> {
  const { id } = await requireAdmin();
  const parsed = deviceSchema.safeParse(input);
  if (!parsed.success) return failed("Este navegador no entregó una dirección válida para las notificaciones.");
  const supabase = await createClient();
  const { error } = await supabase.from("push_devices").upsert({ ...parsed.data, user_id: id }, { onConflict: "endpoint" });
  return error ? failed("No se pudieron activar las notificaciones. Inténtalo de nuevo.") : { ok: true };
}

export async function removeDevice(input: string): Promise<SalonResult> {
  await requireAdmin();
  const parsed = endpoint.safeParse(input);
  if (!parsed.success) return { ok: true };
  const { error } = await (await createClient()).from("push_devices").delete().eq("endpoint", parsed.data);
  return error ? failed("No se pudieron desactivar las notificaciones. Inténtalo de nuevo.") : { ok: true };
}

export async function sendTest(input: string): Promise<SalonResult> {
  await requireAdmin();
  const parsed = endpoint.safeParse(input);
  if (!parsed.success) return failed("Activa las notificaciones de nuevo en este dispositivo.");
  const supabase = await createClient();
  const { data } = await supabase.from("push_devices").select("endpoint, p256dh, auth").eq("endpoint", parsed.data);
  const sent = await sendToDevices(supabase, data ?? [], TEST_NOTICE);
  return sent > 0 ? { ok: true } : failed("No se pudo enviar la prueba. Desactiva las notificaciones y actívalas de nuevo.");
}
