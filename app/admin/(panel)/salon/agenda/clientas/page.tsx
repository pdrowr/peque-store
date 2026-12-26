import { ClientList } from "@/components/admin/agenda/ClientList";
import { getClients } from "@/lib/agenda/clientData";
import { today } from "@/lib/salon/dates";
import { createClient } from "@/lib/supabase/server";

export default async function ClientsPage() {
  return <ClientList clients={await getClients(await createClient())} today={today()} />;
}
