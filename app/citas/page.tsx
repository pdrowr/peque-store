import type { Metadata } from "next";
import Image from "next/image";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { getConfig, getOffer, getSalonPhone } from "@/lib/agenda/data";
import { getDayRate } from "@/lib/salon/data";
import { NAILS_HOME_SCREEN } from "@/lib/agenda/homeScreen";
import { FIXED_ZOOM } from "@/lib/fixedZoom";
import { today } from "@/lib/salon/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase, supabaseServiceKey } from "@/lib/supabase/env";
import { findSlots, requestAppointment } from "./actions";

export const dynamic = "force-dynamic";
export const viewport = FIXED_ZOOM;

const description = "Elige con quién atenderte, tus servicios y la hora.";
export const metadata: Metadata = {
  ...NAILS_HOME_SCREEN,
  title: "Reserva tu cita · Peque Nails",
  description,
  openGraph: { siteName: "Peque Nails", title: "Reserva tu cita · Peque Nails", description, type: "website" },
};

async function loadPage() {
  if (!hasSupabase() || !supabaseServiceKey) return null;
  const supabase = createAdminClient();
  try {
    const [config, offer, salonPhone] = await Promise.all([getConfig(supabase), getOffer(supabase), getSalonPhone(supabase)]);
    if (!config.enabled || offer.services.length === 0) return null;
    const rate = await getDayRate(supabase, today()).catch(() => null);
    return { offer, salonPhone, rate: rate?.rate ?? null };
  } catch (e) {
    console.error("booking page failed:", e instanceof Error ? e.message : e);
    return null;
  }
}

export default async function BookingPage() {
  const page = await loadPage();
  return (
    <div className="bk-page">
      <header className="bk-head">
        <Image className="bk-logo" src="/logo-nails-beauty.png" alt="" width={48} height={48} quality={95} priority />
        <span><strong>Peque Nails</strong><small>Reserva tu cita</small></span>
      </header>
      {page
        ? <BookingFlow mode="client" offer={page.offer} rate={page.rate} salonPhone={page.salonPhone} findSlots={findSlots} book={requestAppointment} />
        : <main className="bk-main"><h1>Por ahora no estamos recibiendo reservas</h1><p className="bk-sub">Escríbenos por WhatsApp y te ayudamos a buscar una hora.</p></main>}
    </div>
  );
}
