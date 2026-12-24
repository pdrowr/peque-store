import { SalonHead } from "@/components/admin/salon/SalonHead";

export const metadata = { title: "Peque Nails · Salón" };

export default function SalonLayout({ children }: { children: React.ReactNode }) {
  return <><SalonHead />{children}</>;
}
