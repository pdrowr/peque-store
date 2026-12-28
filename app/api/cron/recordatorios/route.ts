import { timingSafeEqual } from "node:crypto";
import { remindersOf } from "@/lib/agenda/clients";
import { getAppointments } from "@/lib/agenda/data";
import { remindersNotice } from "@/lib/push/message";
import { notifyAdmins } from "@/lib/push/send";
import { addDays, today } from "@/lib/salon/dates";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function isFromScheduler(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export async function GET(request: Request) {
  if (!isFromScheduler(request)) return new Response("Unauthorized", { status: 401 });
  const supabase = createAdminClient();
  const day = addDays(today(), 1);
  const reminders = remindersOf(await getAppointments(supabase, day), () => "");
  const notice = remindersNotice(day, reminders);
  const devices = notice ? await notifyAdmins(supabase, notice) : 0;
  return Response.json({ day, pending: reminders.filter((r) => !r.reminded).length, devices });
}
