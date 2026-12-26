import { SalonHead } from "@/components/admin/salon/SalonHead";
import { NAILS_ADMIN_HOME_SCREEN } from "@/lib/agenda/homeScreen";

export const metadata = { ...NAILS_ADMIN_HOME_SCREEN, title: "Peque Nails · Salón" };

export default function SalonLayout({ children }: { children: React.ReactNode }) {
  return <><SalonHead />{children}</>;
}
