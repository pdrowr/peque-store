import Link from "next/link";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { getOffer } from "@/lib/agenda/data";
import { getDayRate } from "@/lib/salon/data";
import { today } from "@/lib/salon/dates";
import { createClient } from "@/lib/supabase/server";
import { createAppointment, findSalonSlots } from "../actions";

export default async function NewAppointmentPage() {
  const supabase = await createClient();
  const [offer, rate] = await Promise.all([getOffer(supabase), getDayRate(supabase, today())]);
  if (offer.services.length === 0) return <p className="adm-muted">Primero agrega lo que ofrece el salón en <Link href="/admin/salon/agenda/servicios">Servicios</Link>.</p>;
  return (
    <section className="adm-panel bk-inline">
      <BookingFlow mode="salon" offer={offer} rate={rate?.rate ?? null} findSlots={findSalonSlots} book={createAppointment} />
    </section>
  );
}
