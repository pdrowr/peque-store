import { SalonTabs } from "@/components/admin/salon/SalonTabs";

export const metadata = { title: "Peque Nails · Salón" };

export default function SalonLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="adm-head sal-head"><h1>Salón</h1><SalonTabs /></header>
      {children}
    </>
  );
}
