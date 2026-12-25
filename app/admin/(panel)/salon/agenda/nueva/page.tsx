import Link from "next/link";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { getOffer } from "@/lib/agenda/data";
import { getDayRate } from "@/lib/salon/data";
import { isDay, today } from "@/lib/salon/dates";
import { createClient } from "@/lib/supabase/server";
import { createAppointment, findSalonSlots } from "../actions";

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia } = await searchParams;
  const initialDay = isDay(dia) && dia >= today() ? dia : null;
  const supabase = await createClient();
  const [offer, rate] = await Promise.all([getOffer(supabase), getDayRate(supabase, today())]);
  if (offer.services.length === 0) return <p className="adm-muted">Primero agrega lo que ofrece el salón en <Link href="/admin/salon/agenda/servicios">Servicios</Link>.</p>;
  return (
    <section className="adm-panel bk-inline">
      <BookingFlow key={initialDay} mode="salon" initialDay={initialDay} offer={offer} rate={rate?.rate ?? null} findSlots={findSalonSlots} book={createAppointment} />
    </section>
  );
}
