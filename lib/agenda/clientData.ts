import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "@/lib/fetchAll";
import type { Client, ClientAlert, ClientVisit, KnownClient } from "./clients";

const CLIENT_COLUMNS = "client_key, latest_group_id, client_name, client_phone, visits, no_shows, last_visit, next_visit, spent_usd, owed_usd, note";
const VISIT_COLUMNS = "group_id, client_name, day, starts, status, worker_names, services, charged_usd, is_owed, from_diary";

export const getClients = (supabase: SupabaseClient): Promise<Client[]> =>
  fetchAll<Client>((from, to) => supabase.from("agenda_clients").select(CLIENT_COLUMNS).order("client_name").order("client_key").range(from, to));

export const getKnownClients = async (supabase: SupabaseClient): Promise<KnownClient[]> =>
  (await getClients(supabase)).map(({ client_key, client_name, client_phone, last_visit, next_visit }) => ({ client_key, client_name, client_phone, last_visit, next_visit }));

export async function getClientFile(supabase: SupabaseClient, groupId: string): Promise<{ client: Client; history: ClientVisit[] } | null> {
  const owner = await supabase.from("agenda_client_visits").select("client_key").eq("group_id", groupId).maybeSingle();
  if (owner.error) throw new Error(owner.error.message);
  if (!owner.data) return null;
  const key = owner.data.client_key;
  const [client, history] = await Promise.all([
    supabase.from("agenda_clients").select(CLIENT_COLUMNS).eq("client_key", key).maybeSingle(),
    fetchAll<ClientVisit>((from, to) => supabase.from("agenda_client_visits").select(VISIT_COLUMNS).eq("client_key", key).order("day", { ascending: false }).order("starts", { ascending: false }).order("group_id").range(from, to)),
  ]);
  if (client.error) throw new Error(client.error.message);
  return client.data && { client: client.data as Client, history };
}

export async function getClientAlerts(supabase: SupabaseClient, day: string): Promise<Record<string, ClientAlert>> {
  const { data, error } = await supabase.rpc("agenda_client_alerts", { p_day: day });
  if (error) throw new Error(error.message);
  return Object.fromEntries((data as (ClientAlert & { group_id: string })[]).map(({ group_id, note, no_shows }) => [group_id, { note, no_shows }]));
}
