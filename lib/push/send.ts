import type { SupabaseClient } from "@supabase/supabase-js";
import webpush, { WebPushError } from "web-push";
import { PUBLIC_SITE } from "@/lib/agenda/site";
import type { PushMessage } from "./message";

export type Device = { endpoint: string; p256dh: string; auth: string };

const DAY_SECONDS = 86400;
const TIMEOUT_MS = 8000;
const GONE = [404, 410];

export const pushPublicKey = () => (process.env.VAPID_PRIVATE_KEY && process.env.VAPID_PUBLIC_KEY) || null;

export async function sendToDevices(supabase: SupabaseClient, devices: Device[], message: PushMessage): Promise<number> {
  const publicKey = pushPublicKey();
  if (!publicKey || devices.length === 0) return 0;
  const vapidDetails = { subject: PUBLIC_SITE, publicKey, privateKey: process.env.VAPID_PRIVATE_KEY! };
  const results = await Promise.allSettled(
    devices.map(({ endpoint, p256dh, auth }) => webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), { vapidDetails, TTL: DAY_SECONDS, urgency: "high", timeout: TIMEOUT_MS }))
  );
  const gone: string[] = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") return;
    const status = result.reason instanceof WebPushError ? result.reason.statusCode : null;
    if (status && GONE.includes(status)) gone.push(devices[i].endpoint);
    else console.error("push failed:", status ?? (result.reason as Error)?.message);
  });
  if (gone.length > 0) await supabase.from("push_devices").delete().in("endpoint", gone);
  return results.filter((r) => r.status === "fulfilled").length;
}

export async function notifyAdmins(supabase: SupabaseClient, message: PushMessage): Promise<number> {
  if (!pushPublicKey()) return 0;
  try {
    const admins = await supabase.from("profiles").select("id").eq("role", "admin");
    if (admins.error) throw new Error(admins.error.message);
    if (admins.data.length === 0) return 0;
    const devices = await supabase.from("push_devices").select("endpoint, p256dh, auth").in("user_id", admins.data.map((a) => a.id));
    if (devices.error) throw new Error(devices.error.message);
    return await sendToDevices(supabase, devices.data, message);
  } catch (e) {
    console.error("notifyAdmins failed:", e instanceof Error ? e.message : e);
    return 0;
  }
}
