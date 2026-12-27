import Link from "next/link";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { getKnownClients } from "@/lib/agenda/clientData";
import { getOffer } from "@/lib/agenda/data";
import { getDayRate } from "@/lib/salon/data";
import { isDay, today } from "@/lib/salon/dates";
import { createClient } from "@/lib/supabase/server";
import { createAppointment, findSalonSlots } from "../actions";

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ dia?: string; con?: string; hora?: string }> }) {
  const { dia, con, hora } = await searchParams;
  const initialDay = isDay(dia) && dia >= today() ? dia : null;
  const supabase = await createClient();
  const [offer, rate, clients] = await Promise.all([getOffer(supabase), getDayRate(supabase, today()), getKnownClients(supabase)]);
  if (offer.services.length === 0) return <p className="adm-muted">Primero agrega lo que ofrece el salón en <Link href="/admin/salon/agenda/servicios">Servicios</Link>.</p>;
  const initialWorkerId = offer.workers.find((w) => w.id === con)?.id;
  const initialStarts = initialDay && /^\d{1,4}$/.test(hora ?? "") ? Number(hora) : null;
  return (
    <section className="adm-panel bk-inline">
      <BookingFlow key={`${initialDay}-${initialWorkerId}-${initialStarts}`} mode="salon" clients={clients} exitHref={`/admin/salon/agenda${isDay(dia) ? `?dia=${dia}` : ""}`} initialDay={initialDay} initialWorkerId={initialWorkerId} initialStarts={initialStarts} offer={offer} rate={rate?.rate ?? null} findSlots={findSalonSlots} book={createAppointment} />
    </section>
  );
}
