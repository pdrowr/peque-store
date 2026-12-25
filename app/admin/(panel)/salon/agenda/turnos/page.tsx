import { Anton } from "next/font/google";
import Link from "next/link";
import { TurnsFlyer } from "@/components/admin/agenda/TurnsFlyer";
import { getHandsTurns } from "@/lib/agenda/turns";
import { createClient } from "@/lib/supabase/server";

const display = Anton({ subsets: ["latin"], weight: "400", variable: "--font-display" });

export default async function TurnsPage() {
  const days = await getHandsTurns(await createClient());
  return (
    <div className={display.variable}>
      <div className="ag-top"><Link href="/admin/salon/agenda" className="adm-link-btn">← Volver a las citas</Link></div>
      <p className="adm-muted tf-note">Turnos libres para manos con al menos una persona disponible. Las solicitudes por aprobar cuentan como ocupadas.</p>
      <TurnsFlyer days={days} />
    </div>
  );
}
